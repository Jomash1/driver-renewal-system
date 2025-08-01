const express = require('express');
const { body, validationResult } = require('express-validator');
const { getFirestore, COLLECTIONS } = require('../config/firebase');
const { 
    protect, 
    authorize, 
    hashPassword,
    isValidEmail,
    isValidKenyanPhone,
    isValidKenyanId,
    isValidLicenseNumber,
    generateLicenseNumber,
    sanitizeInput 
} = require('../utils/auth');
const notificationService = require('../services/notificationService');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(protect);
router.use(authorize('admin'));

// Get admin profile data
router.get('/profile', async (req, res) => {
    try {
        const db = getFirestore();
        if (!db) {
            // Mock profile data for development
            return res.status(200).json({
                success: true,
                data: {
                    name: 'Admin User (Mock)',
                    email: 'admin@example.com',
                    phone: '+254712345678',
                    idNumber: '12345678',
                    role: 'admin'
                }
            });
        }

        // req.user should be populated by the 'protect' middleware
        const adminUserRef = db.collection(COLLECTIONS.USERS).doc(req.user.id);
        const adminDoc = await adminUserRef.get();

        if (!adminDoc.exists) {
            return res.status(404).json({
                success: false,
                message: 'Admin profile not found'
            });
        }

        const adminData = adminDoc.data();
        res.status(200).json({
            success: true,
            data: {
                id: adminDoc.id,
                name: adminData.name,
                email: adminData.email,
                phone: adminData.phone,
                idNumber: adminData.idNumber,
                role: adminData.role,
                // Add any other profile fields you want to expose
            }
        });

    } catch (error) {
        console.error('Get admin profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});


// Get admin dashboard data
router.get('/dashboard', async (req, res) => {
    try {
        const db = getFirestore();
        
        if (!db) {
            // Mock admin dashboard data for development
            const mockDashboard = {
                totalDrivers: 1247,
                expiringSoon: 156,
                monthlyRevenue: 468000,
                notificationsSent: 2341,
                drivers: [
                    {
                        id: '1',
                        name: 'John Kamau',
                        email: 'john@example.com',
                        licenseNumber: 'DL123456789',
                        idNumber: '12345678',
                        licenseCategory: 'B',
                        expiryDate: '2024-12-15',
                        status: 'Active'
                    },
                    {
                        id: '2',
                        name: 'Mary Wanjiku',
                        email: 'mary@example.com',
                        licenseNumber: 'DL987654321',
                        idNumber: '87654321',
                        licenseCategory: 'B',
                        expiryDate: '2024-02-28',
                        status: 'Expiring Soon'
                    },
                    {
                        id: '3',
                        name: 'Peter Ochieng',
                        email: 'peter@example.com',
                        licenseNumber: 'DL456789123',
                        idNumber: '45678912',
                        licenseCategory: 'C',
                        expiryDate: '2023-11-30',
                        status: 'Expired'
                    }
                ],
                payments: [
                    {
                        id: '1',
                        date: '2024-01-15T14:30:00',
                        driverName: 'John Kamau',
                        licenseNumber: 'DL123456789',
                        amount: 3000,
                        mpesaCode: 'QA12B3C4D5',
                        status: 'Completed'
                    },
                    {
                        id: '2',
                        date: '2024-01-15T13:45:00',
                        driverName: 'Mary Wanjiku',
                        licenseNumber: 'DL987654321',
                        amount: 3000,
                        mpesaCode: null,
                        status: 'Pending'
                    },
                    {
                        id: '3',
                        date: '2024-01-15T12:20:00',
                        driverName: 'Peter Ochieng',
                        licenseNumber: 'DL456789123',
                        amount: 3000,
                        mpesaCode: null,
                        status: 'Failed'
                    }
                ]
            };

            return res.status(200).json({
                success: true,
                data: mockDashboard
            });
        }

        // Get total drivers count
        const usersQuery = await db.collection(COLLECTIONS.USERS)
            .where('role', '==', 'driver')
            .get();
        const totalDrivers = usersQuery.size;

        // Get drivers expiring soon (within 30 days)
        const thirtyDaysFromNow = new Date();
        thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
        
        const expiringSoonQuery = await db.collection(COLLECTIONS.LICENSES)
            .where('expiryDate', '<=', thirtyDaysFromNow)
            .where('expiryDate', '>', new Date())
            .get();
        const expiringSoon = expiringSoonQuery.size;

        // Get monthly revenue (current month)
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);
        
        const paymentsQuery = await db.collection(COLLECTIONS.PAYMENTS)
            .where('status', '==', 'completed')
            .where('createdAt', '>=', startOfMonth)
            .get();
        
        let monthlyRevenue = 0;
        paymentsQuery.forEach(doc => {
            monthlyRevenue += doc.data().amount;
        });

        // Get notifications sent this month
        const notificationsQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('createdAt', '>=', startOfMonth)
            .get();
        const notificationsSent = notificationsQuery.size;

        // Get drivers data
        const driversData = [];
        for (const userDoc of usersQuery.docs) {
            const userData = userDoc.data();
            const userId = userDoc.id;
            
            // Get license data for this driver
            const licenseQuery = await db.collection(COLLECTIONS.LICENSES)
                .where('userId', '==', userId)
                .limit(1)
                .get();
            
            let licenseData = {};
            if (!licenseQuery.empty) {
                licenseData = licenseQuery.docs[0].data();
            }
            
            driversData.push({
                id: userId,
                name: userData.name,
                email: userData.email,
                phone: userData.phone,
                idNumber: userData.idNumber,
                licenseNumber: licenseData.licenseNumber || null,
                licenseCategory: licenseData.licenseCategory || null,
                // Safely convert Timestamp to ISO string
                expiryDate: licenseData.expiryDate && licenseData.expiryDate.toDate ? licenseData.expiryDate.toDate().toISOString() : null,
                status: licenseData.status || 'Not Set'
            });
        }

        // Get payments data
        const paymentsData = [];
        const allPaymentsQuery = await db.collection(COLLECTIONS.PAYMENTS)
            // .orderBy('createdAt', 'desc') // Removed orderBy to prevent potential index errors
            .limit(50)
            .get();
        
        for (const paymentDoc of allPaymentsQuery.docs) {
            const paymentData = paymentDoc.data();
            
            // Get driver name
            const userDoc = await db.collection(COLLECTIONS.USERS).doc(paymentData.userId).get();
            const driverName = userDoc.exists ? userDoc.data().name : 'Unknown';
            
            paymentsData.push({
                id: paymentDoc.id,
                // Safely convert Timestamp to ISO string
                date: paymentData.createdAt && paymentData.createdAt.toDate ? paymentData.createdAt.toDate().toISOString() : null,
                driverName,
                licenseNumber: paymentData.licenseNumber || 'N/A',
                amount: paymentData.amount,
                mpesaCode: paymentData.mpesaTransactionId || null,
                status: paymentData.status
            });
        }

        // Sort payments data in memory after fetching
        paymentsData.sort((a, b) => new Date(b.date) - new Date(a.date));

        const dashboardData = {
            totalDrivers,
            expiringSoon,
            monthlyRevenue,
            notificationsSent,
            drivers: driversData,
            payments: paymentsData
        };

        res.status(200).json({
            success: true,
            data: dashboardData
        });

    } catch (error) {
        console.error('Get admin dashboard error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get all drivers
router.get('/drivers', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;
        const search = req.query.search || '';
        const status = req.query.status || '';
        const category = req.query.category || '';

        const db = getFirestore();
        
        if (!db) {
            // Mock drivers data for development
            const mockDrivers = [
                {
                    id: '1',
                    name: 'John Kamau',
                    email: 'john@example.com',
                    phone: '+254712345678',
                    idNumber: '12345678',
                    licenseNumber: 'DL123456789',
                    licenseCategory: 'B',
                    expiryDate: '2024-12-15',
                    status: 'Active',
                    createdAt: '2023-01-15T10:30:00Z'
                },
                {
                    id: '2',
                    name: 'Mary Wanjiku',
                    email: 'mary@example.com',
                    phone: '+254723456789',
                    idNumber: '87654321',
                    licenseNumber: 'DL987654321',
                    licenseCategory: 'B',
                    expiryDate: '2024-02-28',
                    status: 'Expiring Soon',
                    createdAt: '2023-02-20T14:15:00Z'
                }
            ];

            // Apply filters
            let filteredDrivers = mockDrivers;
            
            if (search) {
                filteredDrivers = filteredDrivers.filter(driver => 
                    driver.name.toLowerCase().includes(search.toLowerCase()) ||
                    driver.email.toLowerCase().includes(search.toLowerCase()) ||
                    driver.licenseNumber.toLowerCase().includes(search.toLowerCase()) ||
                    driver.idNumber.includes(search)
                );
            }
            
            if (status) {
                filteredDrivers = filteredDrivers.filter(driver => 
                    driver.status.toLowerCase() === status.toLowerCase()
                );
            }
            
            if (category) {
                filteredDrivers = filteredDrivers.filter(driver => 
                    driver.licenseCategory === category
                );
            }

            return res.status(200).json({
                success: true,
                data: {
                    drivers: filteredDrivers.slice(skip, skip + limit),
                    pagination: {
                        page,
                        limit,
                        total: filteredDrivers.length,
                        pages: Math.ceil(filteredDrivers.length / limit)
                    }
                }
            });
        }

        // Build query
        let query = db.collection(COLLECTIONS.USERS).where('role', '==', 'driver');
        
        // Execute query
        const usersQuery = await query.get();
        
        // Get drivers with license data
        const driversData = [];
        for (const userDoc of usersQuery.docs) {
            const userData = userDoc.data();
            const userId = userDoc.id;
            
            // Get license data
            const licenseQuery = await db.collection(COLLECTIONS.LICENSES)
                .where('userId', '==', userId)
                .limit(1)
                .get();
            
            let licenseData = {};
            if (!licenseQuery.empty) {
                licenseData = licenseQuery.docs[0].data();
            }
            
            const driver = {
                id: userId,
                name: userData.name,
                email: userData.email,
                phone: userData.phone,
                idNumber: userData.idNumber,
                licenseNumber: licenseData.licenseNumber || null,
                licenseCategory: licenseData.licenseCategory || null,
                expiryDate: licenseData.expiryDate && licenseData.expiryDate.toDate ? licenseData.expiryDate.toDate().toISOString() : null,
                status: licenseData.status || 'Not Set',
                createdAt: userData.createdAt && userData.createdAt.toDate ? userData.createdAt.toDate().toISOString() : null
            };
            
            // Apply filters
            let includeDriver = true;
            
            if (search) {
                const searchLower = search.toLowerCase();
                includeDriver = driver.name.toLowerCase().includes(searchLower) ||
                                 driver.email.toLowerCase().includes(searchLower) ||
                                 (driver.licenseNumber && driver.licenseNumber.toLowerCase().includes(searchLower)) ||
                                 driver.idNumber.includes(search);
            }
            
            if (status && includeDriver) {
                includeDriver = driver.status.toLowerCase() === status.toLowerCase();
            }
            
            if (category && includeDriver) {
                includeDriver = driver.licenseCategory === category;
            }
            
            if (includeDriver) {
                driversData.push(driver);
            }
        }

        // Apply pagination
        const total = driversData.length;
        const paginatedDrivers = driversData.slice(skip, skip + limit);

        res.status(200).json({
            success: true,
            data: {
                drivers: paginatedDrivers,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get drivers error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Add new driver
router.post('/drivers', [
    body('name').isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('phone').custom((value) => {
        if (!isValidKenyanPhone(value)) {
            throw new Error('Please provide a valid Kenyan phone number (+254...)');
        }
        return true;
    }),
    body('idNumber').custom((value) => {
        if (!isValidKenyanId(value)) {
            throw new Error('Please provide a valid Kenyan ID number');
        }
        return true;
    }),
    body('licenseNumber').optional().custom((value) => {
        if (value && !isValidLicenseNumber(value)) {
            throw new Error('Please provide a valid license number (DL followed by 9 digits)');
        }
        return true;
    }),
    body('category').optional().isIn(['A', 'B', 'C', 'D', 'E']).withMessage('Invalid license category'),
    body('issueDate').optional().isISO8601().withMessage('Please provide a valid issue date'),
    body('expiryDate').optional().isISO8601().withMessage('Please provide a valid expiry date')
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

        const { name, email, phone, idNumber, licenseNumber, category, issueDate, expiryDate } = req.body;

        const db = getFirestore();
        
        if (!db) {
            // Mock add driver for development
            const mockDriver = {
                id: Date.now().toString(),
                name: sanitizeInput(name),
                email: email.toLowerCase().trim(),
                phone: sanitizeInput(phone),
                idNumber: sanitizeInput(idNumber),
                licenseNumber: licenseNumber || generateLicenseNumber(),
                licenseCategory: category || 'B',
                issueDate: issueDate || new Date().toISOString(),
                expiryDate: expiryDate || new Date(Date.now() + 3 * 365 * 24 * 60 * 60 * 1000).toISOString(),
                status: 'Active',
                createdAt: new Date().toISOString()
            };

            return res.status(201).json({
                success: true,
                message: 'Driver added successfully (mock mode)',
                driver: mockDriver
            });
        }

        // Check if user already exists
        const usersRef = db.collection(COLLECTIONS.USERS);
        const existingUserByEmail = await usersRef.where('email', '==', email.toLowerCase().trim()).get();
        const existingUserByPhone = await usersRef.where('phone', '==', phone).get();
        const existingUserById = await usersRef.where('idNumber', '==', idNumber).get();

        if (!existingUserByEmail.empty) {
            return res.status(400).json({
                success: false,
                message: 'User with this email already exists'
            });
        }

        if (!existingUserByPhone.empty) {
            return res.status(400).json({
                success: false,
                message: 'User with this phone number already exists'
            });
        }

        if (!existingUserById.empty) {
            return res.status(400).json({
                success: false,
                message: 'User with this ID number already exists'
            });
        }

        // Check if license number is already in use
        if (licenseNumber) {
            const existingLicense = await db.collection(COLLECTIONS.LICENSES)
                .where('licenseNumber', '==', licenseNumber)
                .get();
            
            if (!existingLicense.empty) {
                return res.status(400).json({
                    success: false,
                    message: 'License number is already in use'
                });
            }
        }

        // Generate default password
        const defaultPassword = 'password123';
        const hashedPassword = await hashPassword(defaultPassword);

        // Create user document
        const userData = {
            name: sanitizeInput(name),
            email: email.toLowerCase().trim(),
            phone: sanitizeInput(phone),
            idNumber: sanitizeInput(idNumber),
            password: hashedPassword,
            role: 'driver',
            createdAt: new Date(),
            updatedAt: new Date(),
            isActive: true,
            emailVerified: false,
            notificationPreferences: {
                smsNotifications: true,
                emailNotifications: true,
                reminder3months: true,
                reminder1month: true,
                reminder1week: true,
                reminder1day: true
            }
        };

        const userRef = await usersRef.add(userData);
        const userId = userRef.id;

        // Create license document if license details provided
        if (licenseNumber || category || issueDate || expiryDate) {
            const finalLicenseNumber = licenseNumber || generateLicenseNumber();
            const finalIssueDate = issueDate ? new Date(issueDate) : new Date();
            const finalExpiryDate = expiryDate ? new Date(expiryDate) : new Date(Date.now() + 3 * 365 * 24 * 60 * 60 * 1000);
            
            // Determine status
            const today = new Date();
            let status = 'Active';
            const daysUntilExpiry = Math.ceil((finalExpiryDate - today) / (1000 * 60 * 60 * 24));
            
            if (daysUntilExpiry < 0) {
                status = 'Expired';
            } else if (daysUntilExpiry <= 30) {
                status = 'Expiring Soon';
            }

            const licenseData = {
                userId,
                licenseNumber: finalLicenseNumber,
                licenseCategory: category || 'B',
                issueDate: finalIssueDate,
                expiryDate: finalExpiryDate,
                status,
                createdAt: new Date(),
                updatedAt: new Date()
            };

            await db.collection(COLLECTIONS.LICENSES).add(licenseData);
        }

        // Send welcome notification to new driver
        try {
            await notificationService.sendWelcomeNotification({
                id: userId,
                name: userData.name,
                email: userData.email,
                phone: userData.phone,
                role: 'driver'
            }, defaultPassword);
        } catch (notificationError) {
            console.error('Welcome notification error:', notificationError);
            // Don't fail driver creation if notification fails
        }

        res.status(201).json({
            success: true,
            message: 'Driver added successfully',
            driver: {
                id: userId,
                name: userData.name,
                email: userData.email,
                phone: userData.phone,
                idNumber: userData.idNumber,
                defaultPassword
            }
        });

    } catch (error) {
        console.error('Add driver error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Delete driver
router.delete('/drivers/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const db = getFirestore();
        
        if (!db) {
            // Mock delete for development
            return res.status(200).json({
                success: true,
                message: 'Driver deleted successfully (mock mode)'
            });
        }

        // Check if user exists and is a driver
        const userRef = db.collection(COLLECTIONS.USERS).doc(id);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).json({
                success: false,
                message: 'Driver not found'
            });
        }

        const userData = userDoc.data();
        if (userData.role !== 'driver') {
            return res.status(400).json({
                success: false,
                message: 'User is not a driver'
            });
        }

        // Delete related documents
        const batch = db.batch();

        // Delete user document
        batch.delete(userRef);

        // Delete license documents
        const licenseQuery = await db.collection(COLLECTIONS.LICENSES)
            .where('userId', '==', id)
            .get();
        
        licenseQuery.forEach(doc => {
            batch.delete(doc.ref);
        });

        // Delete payment documents
        const paymentQuery = await db.collection(COLLECTIONS.PAYMENTS)
            .where('userId', '==', id)
            .get();
        
        paymentQuery.forEach(doc => {
            batch.delete(doc.ref);
        });

        // Delete notification documents
        const notificationQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('userId', '==', id)
            .get();
        
        notificationQuery.forEach(doc => {
            batch.delete(doc.ref);
        });

        // Commit batch delete
        await batch.commit();

        res.status(200).json({
            success: true,
            message: 'Driver deleted successfully'
        });

    } catch (error) {
        console.error('Delete driver error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Send bulk notification
router.post('/notifications/bulk', [
    body('type').isIn(['renewal_reminder', 'payment_reminder', 'system_update', 'custom'])
        .withMessage('Invalid notification type'),
    body('audience').isIn(['all', 'expiring_30', 'expiring_7', 'expired'])
        .withMessage('Invalid target audience'),
    body('message').isLength({ min: 10, max: 500 }).withMessage('Message must be between 10 and 500 characters'),
    body('sendSMS').isBoolean().withMessage('sendSMS must be true or false'),
    body('sendEmail').isBoolean().withMessage('sendEmail must be true or false')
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

        const { type, audience, message, sendSMS, sendEmail } = req.body;

        if (!sendSMS && !sendEmail) {
            return res.status(400).json({
                success: false,
                message: 'At least one notification method must be selected'
            });
        }

        const db = getFirestore();
        
        if (!db) {
            // Mock bulk notification for development
            const mockRecipientCount = audience === 'all' ? 1247 : 
                                       audience === 'expiring_30' ? 156 :
                                       audience === 'expiring_7' ? 45 : 23;

            return res.status(200).json({
                success: true,
                message: 'Bulk notification sent successfully (mock mode)',
                recipientCount: mockRecipientCount
            });
        }

        // Get target users based on audience
        let targetUsers = [];
        
        if (audience === 'all') {
            const usersQuery = await db.collection(COLLECTIONS.USERS)
                .where('role', '==', 'driver')
                .where('isActive', '==', true)
                .get();
            
            usersQuery.forEach(doc => {
                targetUsers.push({
                    id: doc.id,
                    ...doc.data()
                });
            });
        } else {
            // Get users with licenses based on expiry criteria
            let expiryFilter;
            const today = new Date();
            
            if (audience === 'expiring_30') {
                const thirtyDaysFromNow = new Date();
                thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
                expiryFilter = { start: today, end: thirtyDaysFromNow };
            } else if (audience === 'expiring_7') {
                const sevenDaysFromNow = new Date();
                sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
                expiryFilter = { start: today, end: sevenDaysFromNow };
            } else if (audience === 'expired') {
                expiryFilter = { end: today };
            }

            let licenseQuery = db.collection(COLLECTIONS.LICENSES);
            
            if (expiryFilter.start) {
                licenseQuery = licenseQuery.where('expiryDate', '>=', expiryFilter.start);
            }
            if (expiryFilter.end) {
                licenseQuery = licenseQuery.where('expiryDate', '<=', expiryFilter.end);
            }

            const licensesQuery = await licenseQuery.get();
            
            for (const licenseDoc of licensesQuery.docs) {
                const licenseData = licenseDoc.data();
                const userDoc = await db.collection(COLLECTIONS.USERS).doc(licenseData.userId).get();
                
                if (userDoc.exists) {
                    const userData = userDoc.data();
                    if (userData.role === 'driver' && userData.isActive) {
                        targetUsers.push({
                            id: userDoc.id,
                            ...userData
                        });
                    }
                }
            }
        }

        // Use notification service for bulk notifications
        const result = await notificationService.sendBulkNotification(
            targetUsers,
            type,
            getNotificationTitle(type),
            sanitizeInput(message),
            sendEmail,
            sendSMS
        );

        if (result.success) {
            res.status(200).json({
                success: true,
                message: 'Bulk notification sent successfully',
                recipientCount: result.results.successful,
                failedCount: result.results.failed
            });
        } else {
            res.status(500).json({
                success: false,
                message: result.error || 'Failed to send bulk notification'
            });
        }

    } catch (error) {
        console.error('Bulk notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Update system settings
router.put('/settings', async (req, res) => {
    try {
        const settings = req.body;

        const db = getFirestore();
        
        if (!db) {
            // Mock settings update for development
            return res.status(200).json({
                success: true,
                message: 'Settings updated successfully (mock mode)',
                settings
            });
        }

        // Update or create settings document
        const settingsRef = db.collection(COLLECTIONS.SETTINGS).doc('system');
        await settingsRef.set({
            ...settings,
            updatedAt: new Date(),
            updatedBy: req.user.id
        }, { merge: true });

        res.status(200).json({
            success: true,
            message: 'Settings updated successfully',
            settings
        });

    } catch (error) {
        console.error('Update settings error:', error);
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
