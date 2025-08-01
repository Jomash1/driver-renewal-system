const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect, authorize, sanitizeInput } = require('../utils/auth');
const smsService = require('../services/smsService');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(protect);

// Send individual SMS (admin only)
router.post('/send', [
    body('phoneNumber').notEmpty().withMessage('Phone number is required'),
    body('message').isLength({ min: 1, max: 160 }).withMessage('Message must be between 1 and 160 characters'),
    body('senderId').optional().isLength({ max: 11 }).withMessage('Sender ID must be 11 characters or less')
], authorize('admin'), async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const { phoneNumber, message, senderId } = req.body;

        // Format phone number
        const formattedPhone = smsService.formatKenyanPhone(phoneNumber);
        if (!formattedPhone) {
            return res.status(400).json({
                success: false,
                message: 'Invalid Kenyan phone number format'
            });
        }

        // Send SMS
        const result = await smsService.sendSMS(
            formattedPhone,
            sanitizeInput(message),
            senderId
        );

        if (result.success) {
            res.status(200).json({
                success: true,
                message: 'SMS sent successfully',
                messageId: result.messageId,
                cost: result.cost,
                status: result.status
            });
        } else {
            res.status(400).json({
                success: false,
                message: result.error || 'Failed to send SMS'
            });
        }

    } catch (error) {
        console.error('Send SMS error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Send bulk SMS (admin only)
router.post('/bulk', [
    body('recipients').isArray({ min: 1 }).withMessage('Recipients must be a non-empty array'),
    body('recipients.*.phoneNumber').notEmpty().withMessage('Each recipient must have a phone number'),
    body('recipients.*.name').optional().isString().withMessage('Recipient name must be a string'),
    body('message').isLength({ min: 1, max: 160 }).withMessage('Message must be between 1 and 160 characters'),
    body('senderId').optional().isLength({ max: 11 }).withMessage('Sender ID must be 11 characters or less')
], authorize('admin'), async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const { recipients, message, senderId } = req.body;

        // Validate and format phone numbers
        const formattedRecipients = [];
        const invalidNumbers = [];

        recipients.forEach((recipient, index) => {
            const formattedPhone = smsService.formatKenyanPhone(recipient.phoneNumber);
            if (formattedPhone) {
                formattedRecipients.push({
                    phoneNumber: formattedPhone,
                    name: recipient.name || `Recipient ${index + 1}`
                });
            } else {
                invalidNumbers.push(recipient.phoneNumber);
            }
        });

        if (invalidNumbers.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid phone numbers found',
                invalidNumbers
            });
        }

        // Calculate cost estimate
        const costEstimate = smsService.getSMSCost(message.length, formattedRecipients.length);

        // Send bulk SMS
        const result = await smsService.sendBulkSMS(
            formattedRecipients,
            sanitizeInput(message),
            senderId
        );

        if (result.success) {
            res.status(200).json({
                success: true,
                message: 'Bulk SMS sent successfully',
                recipientCount: formattedRecipients.length,
                successful: result.results.successful,
                failed: result.results.failed,
                costEstimate,
                details: result.results.details
            });
        } else {
            res.status(400).json({
                success: false,
                message: result.error || 'Failed to send bulk SMS'
            });
        }

    } catch (error) {
        console.error('Bulk SMS error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get delivery reports (admin only)
router.post('/delivery-reports', [
    body('messageIds').isArray({ min: 1 }).withMessage('Message IDs must be a non-empty array'),
    body('messageIds.*').isString().withMessage('Each message ID must be a string')
], authorize('admin'), async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const { messageIds } = req.body;

        const result = await smsService.getDeliveryReports(messageIds);

        if (result.success) {
            res.status(200).json({
                success: true,
                reports: result.reports
            });
        } else {
            res.status(400).json({
                success: false,
                message: result.error || 'Failed to get delivery reports'
            });
        }

    } catch (error) {
        console.error('Get delivery reports error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get account balance (admin only)
router.get('/balance', authorize('admin'), async (req, res) => {
    try {
        const result = await smsService.getAccountBalance();

        if (result.success) {
            res.status(200).json({
                success: true,
                balance: result.balance,
                currency: result.currency
            });
        } else {
            res.status(400).json({
                success: false,
                message: result.error || 'Failed to get account balance'
            });
        }

    } catch (error) {
        console.error('Get balance error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Calculate SMS cost
router.post('/cost-estimate', [
    body('message').isString().withMessage('Message must be a string'),
    body('recipientCount').isInt({ min: 1 }).withMessage('Recipient count must be a positive integer')
], authorize('admin'), async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const { message, recipientCount } = req.body;

        const costEstimate = smsService.getSMSCost(message.length, recipientCount);

        res.status(200).json({
            success: true,
            costEstimate
        });

    } catch (error) {
        console.error('Cost estimate error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Validate phone number
router.post('/validate-phone', [
    body('phoneNumber').notEmpty().withMessage('Phone number is required')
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

        const { phoneNumber } = req.body;

        const formattedPhone = smsService.formatKenyanPhone(phoneNumber);
        const isValid = !!formattedPhone;

        res.status(200).json({
            success: true,
            isValid,
            originalNumber: phoneNumber,
            formattedNumber: formattedPhone,
            format: isValid ? '+254XXXXXXXXX' : null
        });

    } catch (error) {
        console.error('Phone validation error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get SMS service status (admin only)
router.get('/status', authorize('admin'), async (req, res) => {
    try {
        const status = smsService.getServiceStatus();

        res.status(200).json({
            success: true,
            status
        });

    } catch (error) {
        console.error('Get SMS status error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Test SMS service (admin only)
router.post('/test', [
    body('phoneNumber').notEmpty().withMessage('Phone number is required')
], authorize('admin'), async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const { phoneNumber } = req.body;

        // Format phone number
        const formattedPhone = smsService.formatKenyanPhone(phoneNumber);
        if (!formattedPhone) {
            return res.status(400).json({
                success: false,
                message: 'Invalid Kenyan phone number format'
            });
        }

        // Send test SMS
        const testMessage = 'This is a test message from Driver License Kenya system. Service is working correctly!';
        const result = await smsService.sendSMS(formattedPhone, testMessage);

        if (result.success) {
            res.status(200).json({
                success: true,
                message: 'Test SMS sent successfully',
                messageId: result.messageId,
                cost: result.cost,
                status: result.status
            });
        } else {
            res.status(400).json({
                success: false,
                message: result.error || 'Failed to send test SMS'
            });
        }

    } catch (error) {
        console.error('Test SMS error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;

