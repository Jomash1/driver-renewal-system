const express = require('express');
const { body, validationResult } = require('express-validator');
const { getFirestore, COLLECTIONS } = require('../config/firebase');
const { protect, authorize, isValidLicenseNumber, sanitizeInput } = require('../utils/auth');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(protect);
router.use(authorize('driver'));

// Get driver profile
router.get('/profile', async (req, res) => {
    try {
        const db = getFirestore();
        
        if (!db) {
            // Mock data for development
            const mockProfile = {
                id: req.user.id,
                name: 'John Kamau',
                email: req.user.email,
                phone: '+254712345678',
                idNumber: '12345678',
                licenseNumber: 'DL123456789',
                licenseCategory: 'B',
                issueDate: '2021-12-15',
                expiryDate: '2024-12-15',
                status: 'Active',
                notificationPreferences: {
                    smsNotifications: true,
                    emailNotifications: true,
                    reminder3months: true,
                    reminder1month: true,
                    reminder1week: true,
                    reminder1day: true
                }
            };

            return res.status(200).json({
                success: true,
                data: mockProfile
            });
        }

        // Get user data
        const userRef = db.collection(COLLECTIONS.USERS).doc(req.user.id);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const userData = userDoc.data();

        // Get license data
        const licenseQuery = await db.collection(COLLECTIONS.LICENSES)
            .where('userId', '==', req.user.id)
            .limit(1)
            .get();

        let licenseData = null;
        if (!licenseQuery.empty) {
            const licenseDoc = licenseQuery.docs[0];
            const rawLicenseData = licenseDoc.data();
            licenseData = {
                id: licenseDoc.id,
                ...rawLicenseData,
                // Convert Firestore Timestamps to ISO strings for consistency
                issueDate: rawLicenseData.issueDate && rawLicenseData.issueDate.toDate ? rawLicenseData.issueDate.toDate().toISOString() : null,
                expiryDate: rawLicenseData.expiryDate && rawLicenseData.expiryDate.toDate ? rawLicenseData.expiryDate.toDate().toISOString() : null,
            };
        }

        // Combine user and license data
        const profileData = {
            id: req.user.id,
            name: userData.name,
            email: userData.email,
            phone: userData.phone,
            idNumber: userData.idNumber,
            // Merge license data, ensuring it's not null if no license exists
            ...(licenseData || {}),
            // Ensure notification preferences are included, or default empty object
            notificationPreferences: userData.notificationPreferences || {}
        };

        res.status(200).json({
            success: true,
            data: profileData
        });

    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get dashboard data
router.get('/dashboard', async (req, res) => {
    try {
        const db = getFirestore();
        
        if (!db) {
            // Mock dashboard data for development
            const mockDashboard = {
                license: {
                    status: 'Active',
                    expiryDate: '2024-12-15',
                    licenseNumber: 'DL123456789',
                    licenseCategory: 'B',
                    issueDate: '2021-12-15'
                },
                unreadNotifications: 2,
                lastPayment: {
                    amount: 3000,
                    date: '2024-01-15'
                },
                upcomingRenewal: {
                    daysUntilExpiry: 45,
                    renewalFee: 3000
                }
            };

            return res.status(200).json({
                success: true,
                data: mockDashboard
            });
        }

        // Get license data
        const licenseQuery = await db.collection(COLLECTIONS.LICENSES)
            .where('userId', '==', req.user.id)
            .limit(1)
            .get();

        let licenseData = null;
        if (!licenseQuery.empty) {
            const rawLicenseData = licenseQuery.docs[0].data();
            licenseData = {
                ...rawLicenseData,
                // Convert Firestore Timestamp to Date object for calculations
                issueDate: rawLicenseData.issueDate && rawLicenseData.issueDate.toDate ? rawLicenseData.issueDate.toDate() : null,
                expiryDate: rawLicenseData.expiryDate && rawLicenseData.expiryDate.toDate ? rawLicenseData.expiryDate.toDate() : null,
            };
        }

        // Get unread notifications count
        const notificationsQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('userId', '==', req.user.id)
            .where('read', '==', false)
            .get();

        const unreadNotifications = notificationsQuery.size;

        // Get last payment
        const paymentsQuery = await db.collection(COLLECTIONS.PAYMENTS)
            .where('userId', '==', req.user.id)
            .where('status', '==', 'completed')
            // Removed orderBy to prevent potential index errors.
            // Sorting will be done in memory if needed for display.
            .limit(1)
            .get();

        let lastPayment = null;
        if (!paymentsQuery.empty) {
            const paymentDoc = paymentsQuery.docs[0];
            const paymentData = paymentDoc.data();
            lastPayment = {
                amount: paymentData.amount,
                // Ensure createdAt is a Timestamp before calling toDate()
                date: paymentData.createdAt && paymentData.createdAt.toDate ? paymentData.createdAt.toDate().toISOString() : null
            };
        }

        // Calculate days until expiry
        let upcomingRenewal = null;
        if (licenseData && licenseData.expiryDate) {
            // expiryDate is already a Date object from the conversion above
            const expiryDate = licenseData.expiryDate;
            const today = new Date();
            const daysUntilExpiry = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            
            upcomingRenewal = {
                daysUntilExpiry,
                renewalFee: 3000 // Standard renewal fee
            };
        }

        const dashboardData = {
            license: licenseData ? { // Ensure license data is formatted for frontend
                status: licenseData.status,
                expiryDate: licenseData.expiryDate ? licenseData.expiryDate.toISOString() : null,
                licenseNumber: licenseData.licenseNumber,
                licenseCategory: licenseData.licenseCategory,
                issueDate: licenseData.issueDate ? licenseData.issueDate.toISOString() : null
            } : null,
            unreadNotifications,
            lastPayment,
            upcomingRenewal
        };

        res.status(200).json({
            success: true,
            data: dashboardData
        });

    } catch (error) {
        console.error('Get driver dashboard error:', error); // More specific error message
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Update license information
router.put('/license', [
    body('licenseNumber').custom((value) => {
        if (value && !isValidLicenseNumber(value)) {
            throw new Error('Please provide a valid license number (DL followed by 9 digits)');
        }
        return true;
    }),
    body('licenseCategory').isIn(['A', 'B', 'C', 'D', 'E']).withMessage('Invalid license category'),
    body('issueDate').isISO8601().withMessage('Please provide a valid issue date'),
    body('expiryDate').isISO8601().withMessage('Please provide a valid expiry date')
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

        const { licenseNumber, licenseCategory, issueDate, expiryDate } = req.body;

        // Validate dates
        const issue = new Date(issueDate);
        const expiry = new Date(expiryDate);
        
        if (expiry <= issue) {
            return res.status(400).json({
                success: false,
                message: 'Expiry date must be after issue date'
            });
        }

        const db = getFirestore();
        
        if (!db) {
            // Mock update for development
            const mockLicense = {
                licenseNumber: sanitizeInput(licenseNumber),
                licenseCategory,
                issueDate,
                expiryDate,
                status: 'Active',
                updatedAt: new Date().toISOString()
            };

            return res.status(200).json({
                success: true,
                message: 'License information updated successfully (mock mode)',
                license: mockLicense
            });
        }

        // Check if license number is already in use by another user
        if (licenseNumber) {
            const existingLicenseQuery = await db.collection(COLLECTIONS.LICENSES)
                .where('licenseNumber', '==', licenseNumber)
                .where('userId', '!=', req.user.id)
                .get();

            if (!existingLicenseQuery.empty) {
                return res.status(400).json({
                    success: false,
                    message: 'License number is already in use'
                });
            }
        }

        // Determine license status based on expiry date
        const today = new Date();
        let status = 'Active';
        const daysUntilExpiry = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysUntilExpiry < 0) {
            status = 'Expired';
        } else if (daysUntilExpiry <= 30) {
            status = 'Expiring Soon';
        }

        const licenseData = {
            userId: req.user.id,
            licenseNumber: sanitizeInput(licenseNumber),
            licenseCategory,
            issueDate: new Date(issueDate),
            expiryDate: new Date(expiryDate),
            status,
            updatedAt: new Date()
        };

        // Check if license document exists
        const licenseQuery = await db.collection(COLLECTIONS.LICENSES)
            .where('userId', '==', req.user.id)
            .limit(1)
            .get();

        let licenseRef;
        if (licenseQuery.empty) {
            // Create new license document
            licenseData.createdAt = new Date();
            licenseRef = await db.collection(COLLECTIONS.LICENSES).add(licenseData);
        } else {
            // Update existing license document
            licenseRef = licenseQuery.docs[0].ref;
            await licenseRef.update(licenseData);
        }

        res.status(200).json({
            success: true,
            message: 'License information updated successfully',
            license: {
                id: licenseRef.id,
                ...licenseData,
                // Ensure dates are returned as ISO strings
                issueDate: licenseData.issueDate ? licenseData.issueDate.toISOString() : null,
                expiryDate: licenseData.expiryDate ? licenseData.expiryDate.toISOString() : null,
            }
        });

    } catch (error) {
        console.error('Update license error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Update notification preferences
router.put('/preferences', [
    body('smsNotifications').isBoolean().withMessage('SMS notifications must be true or false'),
    body('emailNotifications').isBoolean().withMessage('Email notifications must be true or false'),
    body('reminder3months').isBoolean().withMessage('3 months reminder must be true or false'),
    body('reminder1month').isBoolean().withMessage('1 month reminder must be true or false'),
    body('reminder1week').isBoolean().withMessage('1 week reminder must be true or false'),
    body('reminder1day').isBoolean().withMessage('1 day reminder must be true or false')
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

        const preferences = req.body;

        const db = getFirestore();
        
        if (!db) {
            // Mock update for development
            return res.status(200).json({
                success: true,
                message: 'Notification preferences updated successfully (mock mode)',
                preferences
            });
        }

        // Update user document with preferences
        const userRef = db.collection(COLLECTIONS.USERS).doc(req.user.id);
        await userRef.update({
            notificationPreferences: preferences,
            updatedAt: new Date()
        });

        res.status(200).json({
            success: true,
            message: 'Notification preferences updated successfully',
            preferences
        });

    } catch (error) {
        console.error('Update preferences error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get notifications
router.get('/notifications', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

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
                    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() // 2 hours ago
                },
                {
                    id: '2',
                    type: 'payment_success',
                    title: 'Payment Successful',
                    message: 'Your renewal payment of KSh 3,000 has been processed successfully.',
                    read: true,
                    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() // 3 days ago
                },
                {
                    id: '3',
                    type: 'profile_update',
                    title: 'Profile Updated',
                    message: 'Your profile information has been updated successfully.',
                    read: true,
                    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString() // 1 week ago
                }
            ];

            return res.status(200).json({
                success: true,
                data: {
                    notifications: mockNotifications.slice(skip, skip + limit),
                    pagination: {
                        page,
                        limit,
                        total: mockNotifications.length,
                        pages: Math.ceil(mockNotifications.length / limit)
                    }
                }
            });
        }

        // Get notifications from database
        const notificationsQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('userId', '==', req.user.id)
            // .orderBy('createdAt', 'desc') // Removed orderBy to prevent potential index errors
            .limit(limit)
            .offset(skip)
            .get();

        const notifications = [];
        notificationsQuery.forEach(doc => {
            const data = doc.data();
            notifications.push({
                id: doc.id,
                ...data,
                // Ensure createdAt is a Timestamp before calling toDate()
                createdAt: data.createdAt && data.createdAt.toDate ? data.createdAt.toDate().toISOString() : null
            });
        });

        // Sort notifications in memory if orderBy was removed
        notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));


        // Get total count
        const totalQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('userId', '==', req.user.id)
            .get();

        const total = totalQuery.size;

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
router.put('/notifications/:id/read', async (req, res) => {
    try {
        const { id } = req.params;

        const db = getFirestore();
        
        if (!db) {
            // Mock update for development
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

module.exports = router;
