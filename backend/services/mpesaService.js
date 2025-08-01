const axios = require('axios');
const { getFirestore, COLLECTIONS } = require('../config/firebase');

class MpesaService {
    constructor() {
        this.consumerKey = process.env.MPESA_CONSUMER_KEY;
        this.consumerSecret = process.env.MPESA_CONSUMER_SECRET;
        this.businessShortCode = process.env.MPESA_BUSINESS_SHORTCODE;
        this.passkey = process.env.MPESA_PASSKEY;
        this.callbackUrl = process.env.MPESA_CALLBACK_URL;
        this.environment = process.env.MPESA_ENVIRONMENT || 'sandbox'; // 'sandbox' or 'production'
        
        // M-Pesa API URLs
        this.baseUrl = this.environment === 'production' 
            ? 'https://api.safaricom.co.ke' 
            : 'https://sandbox.safaricom.co.ke';
            
        this.isConfigured = this.validateConfiguration();
        
        if (this.isConfigured) {
            console.log('✅ M-Pesa service initialized successfully');
        } else {
            console.log('⚠️  M-Pesa service not configured. Payments will be mocked.');
        }
    }

    validateConfiguration() {
        return !!(
            this.consumerKey &&
            this.consumerSecret &&
            this.businessShortCode &&
            this.passkey &&
            this.callbackUrl
        );
    }

    async getAccessToken() {
        try {
            if (!this.isConfigured) {
                return { success: true, token: 'mock_token_' + Date.now() };
            }

            const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
            
            const response = await axios.get(`${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
                headers: {
                    'Authorization': `Basic ${auth}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.data && response.data.access_token) {
                return {
                    success: true,
                    token: response.data.access_token,
                    expiresIn: response.data.expires_in
                };
            } else {
                throw new Error('Invalid response from M-Pesa OAuth API');
            }

        } catch (error) {
            // Enhanced error logging
            console.error('❌ M-Pesa access token error:', error.message);
            if (error.response) {
                console.error('    Status:', error.response.status);
                console.error('    Data:', JSON.stringify(error.response.data, null, 2));
            } else if (error.request) {
                console.error('    No response received:', error.request);
            } else {
                console.error('    Error setting up request:', error.message);
            }
            return {
                success: false,
                error: error.response?.data?.error_description || error.message,
                errorCode: error.response?.data?.errorCode || null,
                statusCode: error.response?.status || null
            };
        }
    }

    generateTimestamp() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hour = String(now.getHours()).padStart(2, '0');
        const minute = String(now.getMinutes()).padStart(2, '0');
        const second = String(now.getSeconds()).padStart(2, '0');
        
        return `${year}${month}${day}${hour}${minute}${second}`;
    }

    generatePassword(timestamp) {
        const data = `${this.businessShortCode}${this.passkey}${timestamp}`;
        return Buffer.from(data).toString('base64');
    }

    formatPhoneNumber(phoneNumber) {
        // Convert to 254XXXXXXXXX format
        let cleaned = phoneNumber.replace(/\s+/g, '').replace(/[^\d+]/g, '');
        
        if (cleaned.startsWith('+254')) {
            cleaned = cleaned.substring(1); // Remove +
        } else if (cleaned.startsWith('0')) {
            cleaned = '254' + cleaned.substring(1); // Replace 0 with 254
        } else if (cleaned.startsWith('7') && cleaned.length === 9) { // Also handle 1 for new Safaricom numbers
            cleaned = '254' + cleaned; // Add 254 prefix
        } else if (cleaned.startsWith('1') && cleaned.length === 9) {
            cleaned = '254' + cleaned;
        }

        // Validate format: must be 254 followed by 9 digits (7 or 1 prefix)
        if (!/^254(7|1)[0-9]{8}$/.test(cleaned)) {
            return null;
        }

        return cleaned;
    }

    async initiateSTKPush(phoneNumber, amount, accountReference, transactionDesc, userId) {
        try {
            if (!this.isConfigured) {
                // Mock STK Push for development
                const mockCheckoutRequestId = 'mock_' + Date.now();
                console.log('📱 Mock M-Pesa STK Push initiated:');
                console.log(`Phone: ${phoneNumber}`);
                console.log(`Amount: KSh ${amount}`);
                console.log(`Reference: ${accountReference}`);
                console.log(`CheckoutRequestID: ${mockCheckoutRequestId}`);
                
                return {
                    success: true,
                    checkoutRequestId: mockCheckoutRequestId,
                    merchantRequestId: 'mock_merchant_' + Date.now(),
                    responseCode: '0',
                    responseDescription: 'Success. Request accepted for processing',
                    customerMessage: 'Success. Request accepted for processing'
                };
            }

            // Format phone number
            const formattedPhone = this.formatPhoneNumber(phoneNumber);
            if (!formattedPhone) {
                // This error is now more likely to be caught by the route's validation
                // but keeping it here as a fallback for internal calls.
                throw new Error('Invalid phone number format after internal formatting.');
            }

            // Get access token
            const tokenResult = await this.getAccessToken();
            if (!tokenResult.success) {
                // Propagate the more detailed error from getAccessToken
                throw new Error('Failed to get access token: ' + (tokenResult.error || 'Unknown error') + 
                                (tokenResult.statusCode ? ` (Status: ${tokenResult.statusCode})` : ''));
            }

            // Generate timestamp and password
            const timestamp = this.generateTimestamp();
            const password = this.generatePassword(timestamp);

            // Prepare STK Push request
            const stkPushData = {
                BusinessShortCode: this.businessShortCode,
                Password: password,
                Timestamp: timestamp,
                TransactionType: 'CustomerPayBillOnline', // Or 'CustomerBuyGoodsOnline' if applicable
                Amount: Math.round(amount), // Ensure integer
                PartyA: formattedPhone, // Customer's phone number
                PartyB: this.businessShortCode, // Your business shortcode
                PhoneNumber: formattedPhone, // Customer's phone number
                CallBackURL: this.callbackUrl,
                AccountReference: accountReference,
                TransactionDesc: transactionDesc
            };

            // --- ADDED LOGGING FOR DEBUGGING ---
            console.log('--- M-Pesa STK Push Request Body ---');
            console.log(JSON.stringify(stkPushData, null, 2)); // Pretty print the JSON
            console.log('------------------------------------');
            // --- END ADDED LOGGING ---

            const response = await axios.post(
                `${this.baseUrl}/mpesa/stkpush/v1/processrequest`,
                stkPushData,
                {
                    headers: {
                        'Authorization': `Bearer ${tokenResult.token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (response.data && response.data.ResponseCode === '0') {
                console.log('✅ STK Push initiated successfully:', response.data.CheckoutRequestID);
                
                return {
                    success: true,
                    checkoutRequestId: response.data.CheckoutRequestID,
                    merchantRequestId: response.data.MerchantRequestID,
                    responseCode: response.data.ResponseCode,
                    responseDescription: response.data.ResponseDescription,
                    customerMessage: response.data.CustomerMessage
                };
            } else {
                // If M-Pesa API returns a non-0 ResponseCode but still a 200 HTTP status
                throw new Error(response.data?.ResponseDescription || 'STK Push failed with unknown response');
            }

        } catch (error) {
            // Enhanced error logging for STK Push
            console.error('❌ STK Push error:', error.message);
            if (error.response) {
                console.error('    Status:', error.response.status);
                console.error('    Data:', JSON.stringify(error.response.data, null, 2));
            } else if (error.request) {
                console.error('    No response received (request made but no response):', error.request);
            } else {
                console.error('    Error setting up request (before sending):', error.message);
            }
            return {
                success: false,
                error: error.response?.data?.errorMessage || error.response?.data?.ResponseDescription || error.message,
                errorCode: error.response?.data?.errorCode || error.response?.data?.ResponseCode || null,
                statusCode: error.response?.status || null
            };
        }
    }

    async querySTKPushStatus(checkoutRequestId) {
        try {
            if (!this.isConfigured) {
                // Mock status query for development
                const mockStatuses = ['pending', 'completed', 'failed'];
                const randomStatus = mockStatuses[Math.floor(Math.random() * mockStatuses.length)];
                
                console.log(`📱 Mock M-Pesa status query for ${checkoutRequestId}: ${randomStatus}`);
                
                return {
                    success: true,
                    status: randomStatus,
                    resultCode: randomStatus === 'completed' ? '0' : randomStatus === 'failed' ? '1' : '1032',
                    resultDesc: randomStatus === 'completed' ? 'The service request is processed successfully.' : 
                                 randomStatus === 'failed' ? 'Transaction failed' : 'Request cancelled by user',
                    mpesaReceiptNumber: randomStatus === 'completed' ? 'MOCK' + Date.now() : null,
                    transactionDate: randomStatus === 'completed' ? new Date().toISOString() : null,
                    phoneNumber: '254712345678'
                };
            }

            // Get access token
            const tokenResult = await this.getAccessToken();
            if (!tokenResult.success) {
                throw new Error('Failed to get access token: ' + (tokenResult.error || 'Unknown error') + 
                                (tokenResult.statusCode ? ` (Status: ${tokenResult.statusCode})` : ''));
            }

            // Generate timestamp and password
            const timestamp = this.generateTimestamp();
            const password = this.generatePassword(timestamp);

            // Prepare query request
            const queryData = {
                BusinessShortCode: this.businessShortCode,
                Password: password,
                Timestamp: timestamp,
                CheckoutRequestID: checkoutRequestId
            };

            // Make query request
            const response = await axios.post(
                `${this.baseUrl}/mpesa/stkpushquery/v1/query`,
                queryData,
                {
                    headers: {
                        'Authorization': `Bearer ${tokenResult.token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (response.data) {
                const data = response.data;
                let status = 'pending';
                
                if (data.ResultCode === '0') {
                    status = 'completed';
                } else if (data.ResultCode === '1032') {
                    status = 'cancelled';
                } else if (data.ResultCode) { // Any other ResultCode indicates a failure
                    status = 'failed';
                }

                return {
                    success: true,
                    status,
                    resultCode: data.ResultCode,
                    resultDesc: data.ResultDesc,
                    mpesaReceiptNumber: data.MpesaReceiptNumber || null,
                    transactionDate: data.TransactionDate || null,
                    phoneNumber: data.PhoneNumber || null
                };
            } else {
                throw new Error('Invalid response from M-Pesa query API');
            }

        } catch (error) {
            // Enhanced error logging for STK Push Query
            console.error('❌ STK Push query error:', error.message);
            if (error.response) {
                console.error('    Status:', error.response.status);
                console.error('    Data:', JSON.stringify(error.response.data, null, 2));
            } else if (error.request) {
                console.error('    No response received (request made but no response):', error.request);
            } else {
                console.error('    Error setting up request (before sending):', error.message);
            }
            return {
                success: false,
                error: error.response?.data?.errorMessage || error.response?.data?.ResponseDescription || error.message,
                errorCode: error.response?.data?.errorCode || error.response?.data?.ResponseCode || null,
                statusCode: error.response?.status || null
            };
        }
    }

    async processCallback(callbackData) {
        try {
            console.log('📱 Processing M-Pesa callback:', JSON.stringify(callbackData, null, 2));

            const stkCallback = callbackData.Body?.stkCallback;
            if (!stkCallback) {
                throw new Error('Invalid callback data structure');
            }

            const checkoutRequestId = stkCallback.CheckoutRequestID;
            const merchantRequestId = stkCallback.MerchantRequestID;
            const resultCode = stkCallback.ResultCode;
            const resultDesc = stkCallback.ResultDesc;

            let paymentData = {
                checkoutRequestId,
                merchantRequestId,
                resultCode,
                resultDesc,
                status: resultCode === 0 ? 'completed' : 'failed',
                processedAt: new Date()
            };

            // Extract payment details if successful
            if (resultCode === 0 && stkCallback.CallbackMetadata?.Item) {
                const metadata = {};
                stkCallback.CallbackMetadata.Item.forEach(item => {
                    metadata[item.Name] = item.Value;
                });

                paymentData = {
                    ...paymentData,
                    amount: metadata.Amount,
                    mpesaReceiptNumber: metadata.MpesaReceiptNumber,
                    transactionDate: metadata.TransactionDate,
                    phoneNumber: metadata.PhoneNumber
                };
            }

            // Update payment in database
            const db = getFirestore();
            if (db) {
                const paymentsQuery = await db.collection(COLLECTIONS.PAYMENTS)
                    .where('checkoutRequestId', '==', checkoutRequestId)
                    .get();

                if (!paymentsQuery.empty) {
                    const paymentDoc = paymentsQuery.docs[0];
                    await paymentDoc.ref.update({
                        status: paymentData.status,
                        resultCode: paymentData.resultCode,
                        resultDesc: paymentData.resultDesc,
                        mpesaReceiptNumber: paymentData.mpesaReceiptNumber || null,
                        mpesaTransactionDate: paymentData.transactionDate || null,
                        mpesaPhoneNumber: paymentData.phoneNumber || null,
                        completedAt: paymentData.status === 'completed' ? new Date() : null,
                        updatedAt: new Date()
                    });

                    console.log(`✅ Payment ${checkoutRequestId} updated: ${paymentData.status}`);
                } else {
                    console.log(`⚠️  Payment record not found for ${checkoutRequestId}`);
                }
            }

            return {
                success: true,
                paymentData
            };

        } catch (error) {
            console.error('❌ Callback processing error:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async getPaymentHistory(userId, page = 1, limit = 10) {
        try {
            const db = getFirestore();
            
            if (!db) {
                // Mock payment history for development
                const mockPayments = [
                    {
                        id: '1',
                        amount: 3000,
                        status: 'completed',
                        mpesaReceiptNumber: 'MOCK123456',
                        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
                        description: 'License renewal fee'
                    },
                    {
                        id: '2',
                        amount: 3000,
                        status: 'failed',
                        mpesaReceiptNumber: null,
                        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
                        description: 'License renewal fee'
                    }
                ];

                return {
                    success: true,
                    payments: mockPayments,
                    pagination: {
                        page,
                        limit,
                        total: mockPayments.length,
                        pages: 1
                    }
                };
            }

            const offset = (page - 1) * limit;

            // Get payments for user
            const paymentsQuery = await db.collection(COLLECTIONS.PAYMENTS)
                .where('userId', '==', userId)
                .orderBy('createdAt', 'desc')
                .limit(limit)
                .offset(offset)
                .get();

            const payments = [];
            paymentsQuery.forEach(doc => {
                const data = doc.data();
                payments.push({
                    id: doc.id,
                    amount: data.amount,
                    status: data.status,
                    mpesaReceiptNumber: data.mpesaReceiptNumber,
                    checkoutRequestId: data.checkoutRequestId,
                    description: data.description,
                    createdAt: data.createdAt.toDate().toISOString(),
                    completedAt: data.completedAt ? data.completedAt.toDate().toISOString() : null
                });
            });

            // Get total count
            const totalQuery = await db.collection(COLLECTIONS.PAYMENTS)
                .where('userId', '==', userId)
                .get();
            const total = totalQuery.size;

            return {
                success: true,
                payments,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            };

        } catch (error) {
            console.error('❌ Get payment history error:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async getPaymentStatistics() {
        try {
            const db = getFirestore();
            
            if (!db) {
                // Mock statistics for development
                return {
                    success: true,
                    stats: {
                        totalPayments: 1250,
                        completedPayments: 1100,
                        failedPayments: 150,
                        totalRevenue: 3300000, // KSh 3.3M
                        averageAmount: 3000,
                        todayPayments: 45,
                        todayRevenue: 135000
                    }
                };
            }

            // Get all payments
            const allPaymentsQuery = await db.collection(COLLECTIONS.PAYMENTS).get();
            const totalPayments = allPaymentsQuery.size;

            let completedPayments = 0;
            let failedPayments = 0;
            let totalRevenue = 0;
            let todayPayments = 0;
            let todayRevenue = 0;

            const today = new Date();
            today.setHours(0, 0, 0, 0);

            allPaymentsQuery.forEach(doc => {
                const data = doc.data();
                
                if (data.status === 'completed') {
                    completedPayments++;
                    totalRevenue += data.amount;
                    
                    // Check if payment was today
                    const paymentDate = data.completedAt?.toDate() || data.createdAt?.toDate();
                    if (paymentDate && paymentDate >= today) {
                        todayPayments++;
                        todayRevenue += data.amount;
                    }
                } else if (data.status === 'failed') {
                    failedPayments++;
                }
            });

            const averageAmount = completedPayments > 0 ? Math.round(totalRevenue / completedPayments) : 0;

            return {
                success: true,
                stats: {
                    totalPayments,
                    completedPayments,
                    failedPayments,
                    totalRevenue,
                    averageAmount,
                    todayPayments,
                    todayRevenue
                }
            };

        } catch (error) {
            console.error('❌ Get payment statistics error:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    getServiceStatus() {
        return {
            isConfigured: this.isConfigured,
            environment: this.environment,
            businessShortCode: this.businessShortCode || 'Not configured',
            callbackUrl: this.callbackUrl || 'Not configured',
            baseUrl: this.baseUrl
        };
    }

    // Utility method to validate M-Pesa phone number
    isValidMpesaPhone(phoneNumber) {
        const formatted = this.formatPhoneNumber(phoneNumber);
        return !!formatted;
    }

    // Calculate M-Pesa transaction fee (approximate)
    calculateTransactionFee(amount) {
        // M-Pesa transaction fees (approximate rates)
        if (amount <= 100) return 0;
        if (amount <= 500) return 7;
        if (amount <= 1000) return 13;
        if (amount <= 1500) return 23;
        if (amount <= 2500) return 33;
        if (amount <= 3500) return 53;
        if (amount <= 5000) return 57;
        if (amount <= 7500) return 78;
        if (amount <= 10000) return 90;
        if (amount <= 15000) return 108;
        if (amount <= 20000) return 118;
        if (amount <= 35000) return 124;
        if (amount <= 50000) return 130;
        return 130; // Maximum fee
    }
}

module.exports = new MpesaService();
