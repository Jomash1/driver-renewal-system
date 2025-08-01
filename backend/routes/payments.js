const express = require('express');
const { body, validationResult } = require('express-validator');
const { getFirestore, COLLECTIONS } = require('../config/firebase');
const { protect, isValidKenyanPhone, sanitizeInput, authorize } = require('../utils/auth');
const notificationService = require('../services/notificationService');
const mpesaService = require('../services/mpesaService');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(protect);

// M-Pesa STK Push (Lipa na M-Pesa Online)
router.post('/mpesa', [
    body('phoneNumber').custom((value) => {
        if (!isValidKenyanPhone(value)) {
            throw new Error('Please provide a valid Kenyan phone number (+254...)');
        }
        return true;
    }),
    body('amount').isInt({ min: 1, max: 100000 }).withMessage('Amount must be between 1 and 100,000'),
    body('description').optional().isLength({ max: 100 }).withMessage('Description must not exceed 100 characters')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const { phoneNumber, amount, description } = req.body;
        const userId = req.user.id;
        const accountReference = `LICENSE_${userId}`;
        const transactionDesc = description || 'Driver License Renewal Fee';

        // Create payment record in database first
        const db = getFirestore();
        const paymentData = {
            userId,
            phoneNumber: mpesaService.formatPhoneNumber(phoneNumber) || phoneNumber,
            amount: parseInt(amount),
            accountReference,
            description: transactionDesc,
            status: 'pending',
            createdAt: new Date(),
            updatedAt: new Date()
        };

        let paymentId;
        if (db) {
            const paymentRef = await db.collection(COLLECTIONS.PAYMENTS).add(paymentData);
            paymentId = paymentRef.id;
        } else {
            paymentId = 'mock_payment_' + Date.now();
            console.log('💳 Mock payment record created:', paymentId);
        }

        // Initiate STK Push using M-Pesa service
        const stkResult = await mpesaService.initiateSTKPush(
            phoneNumber,
            amount,
            accountReference,
            transactionDesc,
            userId
        );

        if (stkResult.success) {
            // Update payment record with checkout request ID
            if (db) {
                await db.collection(COLLECTIONS.PAYMENTS).doc(paymentId).update({
                    checkoutRequestId: stkResult.checkoutRequestId,
                    merchantRequestId: stkResult.merchantRequestId,
                    updatedAt: new Date()
                });
            }

            return res.status(200).json({
                success: true,
                message: 'Payment request initiated successfully',
                paymentId,
                checkoutRequestId: stkResult.checkoutRequestId,
                instructions: stkResult.customerMessage || 'Check your phone for M-Pesa prompt'
            });
        } else {
            // Update payment status to failed
            if (db) {
                await db.collection(COLLECTIONS.PAYMENTS).doc(paymentId).update({
                    status: 'failed',
                    errorMessage: stkResult.error,
                    updatedAt: new Date()
                });
            }

            return res.status(400).json({
                success: false,
                message: stkResult.error || 'Failed to initiate payment'
            });
        }

    } catch (error) {
        console.error('M-Pesa payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during payment processing'
        });
    }
});

// Check payment status
router.get('/status/:checkoutRequestId', async (req, res) => {
    try {
        const { checkoutRequestId } = req.params;

        // Query STK Push status using M-Pesa service
        const statusResult = await mpesaService.querySTKPushStatus(checkoutRequestId);

        if (statusResult.success) {
            // Update payment record in database if status changed
            const db = getFirestore();
            if (db) {
                const paymentQuery = await db.collection(COLLECTIONS.PAYMENTS)
                    .where('checkoutRequestId', '==', checkoutRequestId)
                    .where('userId', '==', req.user.id)
                    .limit(1)
                    .get();

                if (!paymentQuery.empty) {
                    const paymentDoc = paymentQuery.docs[0];
                    const currentData = paymentDoc.data();

                    // Update if status has changed
                    if (currentData.status !== statusResult.status) {
                        const updateData = {
                            status: statusResult.status,
                            resultCode: statusResult.resultCode,
                            resultDesc: statusResult.resultDesc,
                            updatedAt: new Date()
                        };

                        if (statusResult.status === 'completed') {
                            updateData.mpesaReceiptNumber = statusResult.mpesaReceiptNumber;
                            updateData.mpesaTransactionDate = statusResult.transactionDate;
                            updateData.mpesaPhoneNumber = statusResult.phoneNumber;
                            updateData.completedAt = new Date();
                        }

                        await paymentDoc.ref.update(updateData);
                    }
                }
            }

            res.status(200).json({
                success: true,
                status: statusResult.status,
                resultCode: statusResult.resultCode,
                resultDesc: statusResult.resultDesc,
                mpesaReceiptNumber: statusResult.mpesaReceiptNumber,
                transactionDate: statusResult.transactionDate
            });
        } else {
            res.status(400).json({
                success: false,
                message: statusResult.error || 'Failed to check payment status'
            });
        }

    } catch (error) {
        console.error('Payment status check error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// M-Pesa callback URL
router.post('/mpesa/callback', async (req, res) => {
    try {
        const callbackData = req.body;
        console.log('📱 M-Pesa Callback received:', JSON.stringify(callbackData, null, 2));

        // Process callback using M-Pesa service
        const result = await mpesaService.processCallback(callbackData);

        if (result.success) {
            const paymentData = result.paymentData;
            
            // Send payment confirmation notification if successful
            if (paymentData.status === 'completed') {
                try {
                    const db = getFirestore();
                    if (db) {
                        // Get payment record to find user
                        const paymentQuery = await db.collection(COLLECTIONS.PAYMENTS)
                            .where('checkoutRequestId', '==', paymentData.checkoutRequestId)
                            .limit(1)
                            .get();

                        if (!paymentQuery.empty) {
                            const paymentDoc = paymentQuery.docs[0];
                            const payment = paymentDoc.data();
                            
                            // Get user data for notification
                            const userDoc = await db.collection(COLLECTIONS.USERS).doc(payment.userId).get();
                            if (userDoc.exists) {
                                const userData = userDoc.data();
                                await notificationService.sendPaymentConfirmation(
                                    { ...userData, id: payment.userId },
                                    {
                                        ...payment,
                                        mpesaReceiptNumber: paymentData.mpesaReceiptNumber,
                                        mpesaTransactionId: paymentData.transactionDate
                                    }
                                );
                            }
                        }
                    }
                } catch (notificationError) {
                    console.error('Payment notification error:', notificationError);
                    // Don't fail callback processing if notification fails
                }
            }

            // Respond to M-Pesa
            res.status(200).json({
                ResultCode: 0,
                ResultDesc: 'Callback processed successfully'
            });
        } else {
            console.error('Callback processing failed:', result.error);
            res.status(200).json({
                ResultCode: 1,
                ResultDesc: 'Callback processing failed'
            });
        }

    } catch (error) {
        console.error('M-Pesa callback error:', error);
        res.status(200).json({
            ResultCode: 1,
            ResultDesc: 'Internal server error'
        });
    }
});

// Get payment history for current user
router.get('/history', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const userId = req.user.id;

        // Get payment history using M-Pesa service
        const result = await mpesaService.getPaymentHistory(userId, page, limit);

        if (result.success) {
            res.status(200).json({
                success: true,
                data: {
                    payments: result.payments,
                    pagination: result.pagination
                }
            });
        } else {
            res.status(500).json({
                success: false,
                message: result.error || 'Failed to get payment history'
            });
        }

    } catch (error) {
        console.error('Payment history error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Admin: Get all payments
router.get('/admin/all', authorize('admin'), async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const status = req.query.status || '';

        const db = getFirestore();
        
        if (!db) {
            // Mock admin payments for development
            const mockPayments = [
                {
                    id: '1',
                    userId: '1',
                    userName: 'John Kamau',
                    amount: 3000,
                    status: 'completed',
                    mpesaReceiptNumber: 'MOCK123456',
                    createdAt: new Date().toISOString()
                }
            ];

            return res.status(200).json({
                success: true,
                data: {
                    payments: mockPayments,
                    pagination: {
                        page,
                        limit,
                        total: mockPayments.length,
                        pages: 1
                    }
                }
            });
        }

        const offset = (page - 1) * limit;

        // Build query
        let query = db.collection(COLLECTIONS.PAYMENTS).orderBy('createdAt', 'desc');
        
        if (status) {
            query = query.where('status', '==', status);
        }

        // Get payments
        const paymentsQuery = await query.limit(limit).offset(offset).get();
        
        const payments = [];
        for (const doc of paymentsQuery.docs) {
            const data = doc.data();
            
            // Get user name
            const userDoc = await db.collection(COLLECTIONS.USERS).doc(data.userId).get();
            const userName = userDoc.exists ? userDoc.data().name : 'Unknown';
            
            payments.push({
                id: doc.id,
                userId: data.userId,
                userName,
                phoneNumber: data.phoneNumber,
                amount: data.amount,
                status: data.status,
                description: data.description,
                mpesaReceiptNumber: data.mpesaReceiptNumber,
                checkoutRequestId: data.checkoutRequestId,
                createdAt: data.createdAt.toDate().toISOString(),
                completedAt: data.completedAt ? data.completedAt.toDate().toISOString() : null
            });
        }

        // Get total count
        let totalQuery = db.collection(COLLECTIONS.PAYMENTS);
        if (status) {
            totalQuery = totalQuery.where('status', '==', status);
        }
        
        const totalSnapshot = await totalQuery.get();
        const total = totalSnapshot.size;

        res.status(200).json({
            success: true,
            data: {
                payments,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get admin payments error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Admin: Get payment statistics
router.get('/admin/stats', authorize('admin'), async (req, res) => {
    try {
        // Get payment statistics using M-Pesa service
        const result = await mpesaService.getPaymentStatistics();

        if (result.success) {
            res.status(200).json({
                success: true,
                data: result.stats
            });
        } else {
            res.status(500).json({
                success: false,
                message: result.error || 'Failed to get payment statistics'
            });
        }

    } catch (error) {
        console.error('Payment statistics error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;

