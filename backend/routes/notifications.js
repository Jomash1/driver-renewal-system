const express = require('express');
const { body, validationResult } = require('express-validator');
const { getFirestore, COLLECTIONS } = require('../config/firebase');
const { protect, authorize, sanitizeInput } = require('../utils/auth');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(protect);

// Send individual notification
router.post('/send', [
    body('userId').notEmpty().withMessage('User ID is required'),
    body('type').isIn(['renewal_reminder', 'payment_reminder', 'system_update', 'custom'])
        .withMessage('Invalid notification type'),
    body('message').isLength({ min: 10, max: 500 }).withMessage('Message must be between 10 and 500 characters'),
    body('sendSMS').optional().isBoolean().withMessage('sendSMS must be true or false'),
    body('sendEmail').optional().isBoolean().withMessage('sendEmail must be true or false')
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

        const { userId, type, message, sendSMS = true, sendEmail = true } = req.body;

        const db = getFirestore();
        
        if (!db) {
            // Mock notification sending for development
            return res.status(200).json({
                success: true,
                message: 'Notification sent successfully (mock mode)',
                notificationId: `mock_${Date.now()}`
            });
        }

        // Check if target user exists
        const userDoc = await db.collection(COLLECTIONS.USERS).doc(userId).get();
        if (!userDoc.exists) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const userData = userDoc.data();

        // Create notification document
        const notificationData = {
            userId,
            type,
            title: getNotificationTitle(type),
            message: sanitizeInput(message),
            read: false,
            createdAt: new Date(),
            sentVia: {
                sms: sendSMS,
                email: sendEmail
            },
            recipientEmail: userData.email,
            recipientPhone: userData.phone,
            sentBy: req.user.id
        };

        const notificationRef = await db.collection(COLLECTIONS.NOTIFICATIONS).add(notificationData);

        // TODO: Integrate with SMS and Email services to actually send notifications
        // This would be implemented with NodeMailer and Africa's Talking

        res.status(201).json({
            success: true,
            message: 'Notification sent successfully',
            notificationId: notificationRef.id
        });

    } catch (error) {
        console.error('Send notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get notifications for current user
router.get('/my', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const unreadOnly = req.query.unreadOnly === 'true';

        const db = getFirestore();
        
        if (!db) {
            // Mock notifications for development
            const mockNotifications = [
                {
                    id: '1',
                    type: 'renewal_reminder',
                    title: 'License Expiring Soon',
                    message: 'Your driver\'s license will expire in 30 days. Please renew to avoid penalties.',
                    read: false,
                    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
                },
                {
                    id: '2',
                    type: 'payment_success',
                    title: 'Payment Successful',
                    message: 'Your renewal payment of KSh 3,000 has been processed successfully.',
                    read: true,
                    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
                }
            ];

            let filteredNotifications = mockNotifications;
            if (unreadOnly) {
                filteredNotifications = mockNotifications.filter(n => !n.read);
            }

            return res.status(200).json({
                success: true,
                data: {
                    notifications: filteredNotifications.slice(skip, skip + limit),
                    pagination: {
                        page,
                        limit,
                        total: filteredNotifications.length,
                        pages: Math.ceil(filteredNotifications.length / limit)
                    }
                }
            });
        }

        // Build query
        let query = db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('userId', '==', req.user.id)
            .orderBy('createdAt', 'desc');

        if (unreadOnly) {
            query = query.where('read', '==', false);
        }

        // Get notifications
        const notificationsQuery = await query.limit(limit).offset(skip).get();

        const notifications = [];
        notificationsQuery.forEach(doc => {
            const data = doc.data();
            notifications.push({
                id: doc.id,
                type: data.type,
                title: data.title,
                message: data.message,
                read: data.read,
                createdAt: data.createdAt.toDate().toISOString(),
                readAt: data.readAt ? data.readAt.toDate().toISOString() : null
            });
        });

        // Get total count
        let totalQuery = db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('userId', '==', req.user.id);
        
        if (unreadOnly) {
            totalQuery = totalQuery.where('read', '==', false);
        }
        
        const totalSnapshot = await totalQuery.get();
        const total = totalSnapshot.size;

        res.status(200).json({
            success: true,
            data: {
                notifications,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Mark notification as read
router.put('/:id/read', async (req, res) => {
    try {
        const { id } = req.params;

        const db = getFirestore();
        
        if (!db) {
            // Mock mark as read for development
            return res.status(200).json({
                success: true,
                message: 'Notification marked as read (mock mode)'
            });
        }

        const notificationRef = db.collection(COLLECTIONS.NOTIFICATIONS).doc(id);
        const notificationDoc = await notificationRef.get();

        if (!notificationDoc.exists) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        const notificationData = notificationDoc.data();

        // Check if notification belongs to the user
        if (notificationData.userId !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to access this notification'
            });
        }

        // Update notification as read
        await notificationRef.update({
            read: true,
            readAt: new Date()
        });

        res.status(200).json({
            success: true,
            message: 'Notification marked as read'
        });

    } catch (error) {
        console.error('Mark notification as read error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Mark all notifications as read
router.put('/mark-all-read', async (req, res) => {
    try {
        const db = getFirestore();
        
        if (!db) {
            // Mock mark all as read for development
            return res.status(200).json({
                success: true,
                message: 'All notifications marked as read (mock mode)'
            });
        }

        // Get all unread notifications for the user
        const unreadQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('userId', '==', req.user.id)
            .where('read', '==', false)
            .get();

        if (unreadQuery.empty) {
            return res.status(200).json({
                success: true,
                message: 'No unread notifications found'
            });
        }

        // Update all unread notifications
        const batch = db.batch();
        const readAt = new Date();

        unreadQuery.forEach(doc => {
            batch.update(doc.ref, {
                read: true,
                readAt
            });
        });

        await batch.commit();

        res.status(200).json({
            success: true,
            message: `${unreadQuery.size} notifications marked as read`
        });

    } catch (error) {
        console.error('Mark all notifications as read error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Delete notification
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const db = getFirestore();
        
        if (!db) {
            // Mock delete for development
            return res.status(200).json({
                success: true,
                message: 'Notification deleted (mock mode)'
            });
        }

        const notificationRef = db.collection(COLLECTIONS.NOTIFICATIONS).doc(id);
        const notificationDoc = await notificationRef.get();

        if (!notificationDoc.exists) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        const notificationData = notificationDoc.data();

        // Check if notification belongs to the user
        if (notificationData.userId !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to delete this notification'
            });
        }

        // Delete notification
        await notificationRef.delete();

        res.status(200).json({
            success: true,
            message: 'Notification deleted successfully'
        });

    } catch (error) {
        console.error('Delete notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Admin: Get all notifications
router.get('/admin/all', authorize('admin'), async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;
        const type = req.query.type || '';
        const userId = req.query.userId || '';

        const db = getFirestore();
        
        if (!db) {
            // Mock admin notifications for development
            const mockNotifications = [
                {
                    id: '1',
                    userId: '1',
                    recipientName: 'John Kamau',
                    type: 'renewal_reminder',
                    title: 'License Expiring Soon',
                    message: 'Your license expires in 30 days',
                    read: false,
                    createdAt: new Date().toISOString()
                }
            ];

            return res.status(200).json({
                success: true,
                data: {
                    notifications: mockNotifications,
                    pagination: {
                        page,
                        limit,
                        total: mockNotifications.length,
                        pages: 1
                    }
                }
            });
        }

        // Build query
        let query = db.collection(COLLECTIONS.NOTIFICATIONS).orderBy('createdAt', 'desc');
        
        if (type) {
            query = query.where('type', '==', type);
        }
        
        if (userId) {
            query = query.where('userId', '==', userId);
        }

        // Get notifications
        const notificationsQuery = await query.limit(limit).offset(skip).get();
        
        const notifications = [];
        for (const doc of notificationsQuery.docs) {
            const data = doc.data();
            
            // Get recipient name
            const userDoc = await db.collection(COLLECTIONS.USERS).doc(data.userId).get();
            const recipientName = userDoc.exists ? userDoc.data().name : 'Unknown';
            
            notifications.push({
                id: doc.id,
                userId: data.userId,
                recipientName,
                recipientEmail: data.recipientEmail,
                recipientPhone: data.recipientPhone,
                type: data.type,
                title: data.title,
                message: data.message,
                read: data.read,
                sentVia: data.sentVia,
                createdAt: data.createdAt.toDate().toISOString(),
                readAt: data.readAt ? data.readAt.toDate().toISOString() : null
            });
        }

        // Get total count
        let totalQuery = db.collection(COLLECTIONS.NOTIFICATIONS);
        if (type) {
            totalQuery = totalQuery.where('type', '==', type);
        }
        if (userId) {
            totalQuery = totalQuery.where('userId', '==', userId);
        }
        
        const totalSnapshot = await totalQuery.get();
        const total = totalSnapshot.size;

        res.status(200).json({
            success: true,
            data: {
                notifications,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get admin notifications error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Admin: Delete notification
router.delete('/admin/:id', authorize('admin'), async (req, res) => {
    try {
        const { id } = req.params;

        const db = getFirestore();
        
        if (!db) {
            // Mock delete for development
            return res.status(200).json({
                success: true,
                message: 'Notification deleted (mock mode)'
            });
        }

        const notificationRef = db.collection(COLLECTIONS.NOTIFICATIONS).doc(id);
        const notificationDoc = await notificationRef.get();

        if (!notificationDoc.exists) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        // Delete notification
        await notificationRef.delete();

        res.status(200).json({
            success: true,
            message: 'Notification deleted successfully'
        });

    } catch (error) {
        console.error('Admin delete notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get notification statistics
router.get('/stats', authorize('admin'), async (req, res) => {
    try {
        const db = getFirestore();
        
        if (!db) {
            // Mock stats for development
            return res.status(200).json({
                success: true,
                data: {
                    total: 2341,
                    unread: 156,
                    byType: {
                        renewal_reminder: 1200,
                        payment_reminder: 800,
                        system_update: 241,
                        custom: 100
                    },
                    thisMonth: 456
                }
            });
        }

        // Get total notifications
        const totalQuery = await db.collection(COLLECTIONS.NOTIFICATIONS).get();
        const total = totalQuery.size;

        // Get unread notifications
        const unreadQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('read', '==', false)
            .get();
        const unread = unreadQuery.size;

        // Get notifications by type
        const types = ['renewal_reminder', 'payment_reminder', 'system_update', 'custom'];
        const byType = {};
        
        for (const type of types) {
            const typeQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
                .where('type', '==', type)
                .get();
            byType[type] = typeQuery.size;
        }

        // Get this month's notifications
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);
        
        const thisMonthQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('createdAt', '>=', startOfMonth)
            .get();
        const thisMonth = thisMonthQuery.size;

        res.status(200).json({
            success: true,
            data: {
                total,
                unread,
                byType,
                thisMonth
            }
        });

    } catch (error) {
        console.error('Get notification stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Helper function to get notification title based on type
function getNotificationTitle(type) {
    switch (type) {
        case 'renewal_reminder':
            return 'License Renewal Reminder';
        case 'payment_reminder':
            return 'Payment Reminder';
        case 'system_update':
            return 'System Update';
        case 'custom':
            return 'Important Notice';
        default:
            return 'Notification';
    }
}

module.exports = router;

