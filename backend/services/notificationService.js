const emailService = require('./emailService');
const smsService = require('./smsService');
const { getFirestore, COLLECTIONS } = require('../config/firebase');

class NotificationService {
    constructor() {
        this.emailService = emailService;
        this.smsService = smsService;
    }

    async sendWelcomeNotification(userData, temporaryPassword = null) {
        try {
            const results = {
                email: null,
                sms: null,
                database: null
            };

            // Send welcome email
            if (userData.email) {
                results.email = await this.emailService.sendWelcomeEmail(
                    userData.email,
                    userData.name,
                    userData.role,
                    temporaryPassword
                );
            }

            // Send welcome SMS
            if (userData.phone && this.smsService) {
                results.sms = await this.smsService.sendWelcomeSMS(
                    userData.phone,
                    userData.name,
                    process.env.FRONTEND_URL || 'http://localhost:3000',
                    temporaryPassword
                );
            }

            // Save notification to database
            results.database = await this.saveNotificationToDatabase({
                userId: userData.id,
                type: 'welcome',
                title: 'Welcome to Driver License System',
                message: `Welcome ${userData.name}! Your account has been successfully created.`,
                recipientEmail: userData.email,
                recipientPhone: userData.phone,
                sentVia: {
                    email: !!results.email?.success,
                    sms: !!results.sms?.success
                }
            });

            return {
                success: true,
                results
            };

        } catch (error) {
            console.error('Welcome notification error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async sendLicenseExpiryReminder(userData, licenseData, daysUntilExpiry) {
        try {
            const results = {
                email: null,
                sms: null,
                database: null
            };

            // Send expiry reminder email
            if (userData.email && userData.notificationPreferences?.emailNotifications !== false) {
                results.email = await this.emailService.sendLicenseExpiryReminder(
                    userData.email,
                    userData.name,
                    licenseData.licenseNumber,
                    licenseData.expiryDate,
                    daysUntilExpiry
                );
            }

            // Send expiry reminder SMS
            if (userData.phone && userData.notificationPreferences?.smsNotifications !== false && this.smsService) {
                results.sms = await this.smsService.sendLicenseExpirySMS(
                    userData.phone,
                    userData.name,
                    licenseData.licenseNumber,
                    daysUntilExpiry,
                    process.env.FRONTEND_URL || 'http://localhost:3000'
                );
            }

            // Save notification to database
            results.database = await this.saveNotificationToDatabase({
                userId: userData.id,
                type: 'renewal_reminder',
                title: `License Expiry Reminder - ${daysUntilExpiry} days remaining`,
                message: `Your driver's license ${licenseData.licenseNumber} will expire in ${daysUntilExpiry} days. Please renew to avoid penalties.`,
                recipientEmail: userData.email,
                recipientPhone: userData.phone,
                sentVia: {
                    email: !!results.email?.success,
                    sms: !!results.sms?.success
                },
                metadata: {
                    licenseNumber: licenseData.licenseNumber,
                    expiryDate: licenseData.expiryDate,
                    daysUntilExpiry
                }
            });

            return {
                success: true,
                results
            };

        } catch (error) {
            console.error('License expiry reminder error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async sendPaymentConfirmation(userData, paymentData) {
        try {
            const results = {
                email: null,
                sms: null,
                database: null
            };

            // Send payment confirmation email
            if (userData.email) {
                results.email = await this.emailService.sendPaymentConfirmation(
                    userData.email,
                    userData.name,
                    paymentData.amount,
                    paymentData.mpesaReceiptNumber,
                    paymentData.licenseNumber || 'N/A'
                );
            }

            // Send payment confirmation SMS
            if (userData.phone && this.smsService) {
                results.sms = await this.smsService.sendPaymentConfirmationSMS(
                    userData.phone,
                    userData.name,
                    paymentData.amount,
                    paymentData.mpesaReceiptNumber
                );
            }

            // Save notification to database
            results.database = await this.saveNotificationToDatabase({
                userId: userData.id,
                type: 'payment_success',
                title: 'Payment Confirmation',
                message: `Your payment of KSh ${paymentData.amount} has been processed successfully. M-Pesa Code: ${paymentData.mpesaReceiptNumber}`,
                recipientEmail: userData.email,
                recipientPhone: userData.phone,
                sentVia: {
                    email: !!results.email?.success,
                    sms: !!results.sms?.success
                },
                metadata: {
                    amount: paymentData.amount,
                    mpesaCode: paymentData.mpesaReceiptNumber,
                    paymentId: paymentData.id
                }
            });

            return {
                success: true,
                results
            };

        } catch (error) {
            console.error('Payment confirmation error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async sendCustomNotification(userData, title, message, sendEmail = true, sendSMS = true) {
        try {
            const results = {
                email: null,
                sms: null,
                database: null
            };

            // Send custom email
            if (userData.email && sendEmail) {
                results.email = await this.emailService.sendCustomNotification(
                    userData.email,
                    userData.name,
                    title,
                    message
                );
            }

            // Send custom SMS
            if (userData.phone && sendSMS && this.smsService) {
                results.sms = await this.smsService.sendCustomSMS(userData.phone, message);
            }

            // Save notification to database
            results.database = await this.saveNotificationToDatabase({
                userId: userData.id,
                type: 'custom',
                title,
                message,
                recipientEmail: userData.email,
                recipientPhone: userData.phone,
                sentVia: {
                    email: sendEmail && !!results.email?.success,
                    sms: sendSMS && !!results.sms?.success
                }
            });

            return {
                success: true,
                results
            };

        } catch (error) {
            console.error('Custom notification error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async sendBulkNotification(targetUsers, type, title, message, sendEmail = true, sendSMS = true) {
        try {
            const results = {
                successful: 0,
                failed: 0,
                details: []
            };

            for (const userData of targetUsers) {
                try {
                    let notificationResult;

                    switch (type) {
                        case 'renewal_reminder':
                            // For bulk renewal reminders, we need license data
                            // This would typically be passed or fetched
                            notificationResult = await this.sendCustomNotification(
                                userData,
                                title || 'License Renewal Reminder',
                                message,
                                sendEmail,
                                sendSMS
                            );
                            break;
                        
                        case 'payment_reminder':
                            notificationResult = await this.sendCustomNotification(
                                userData,
                                title || 'Payment Reminder',
                                message,
                                sendEmail,
                                sendSMS
                            );
                            break;
                        
                        case 'system_update':
                            notificationResult = await this.sendCustomNotification(
                                userData,
                                title || 'System Update',
                                message,
                                sendEmail,
                                sendSMS
                            );
                            break;
                        
                        default:
                            notificationResult = await this.sendCustomNotification(
                                userData,
                                title,
                                message,
                                sendEmail,
                                sendSMS
                            );
                    }

                    if (notificationResult.success) {
                        results.successful++;
                    } else {
                        results.failed++;
                    }

                    results.details.push({
                        userId: userData.id,
                        email: userData.email,
                        success: notificationResult.success,
                        error: notificationResult.error || null
                    });

                } catch (error) {
                    results.failed++;
                    results.details.push({
                        userId: userData.id,
                        email: userData.email,
                        success: false,
                        error: error.message
                    });
                }
            }

            return {
                success: true,
                results
            };

        } catch (error) {
            console.error('Bulk notification error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async sendPasswordResetNotification(userData, resetToken) {
        try {
            const results = {
                email: null,
                sms: null,
                database: null
            };

            // Send password reset email
            if (userData.email) {
                results.email = await this.emailService.sendPasswordReset(
                    userData.email,
                    userData.name,
                    resetToken
                );
            }

            // Send password reset SMS
            if (userData.phone && this.smsService) {
                const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password.html?token=${resetToken}`;
                results.sms = await this.smsService.sendPasswordResetSMS(
                    userData.phone,
                    userData.name,
                    resetUrl
                );
            }

            // Save notification to database
            results.database = await this.saveNotificationToDatabase({
                userId: userData.id,
                type: 'password_reset',
                title: 'Password Reset Request',
                message: 'A password reset was requested for your account. If this was not you, please ignore this message.',
                recipientEmail: userData.email,
                recipientPhone: userData.phone,
                sentVia: {
                    email: !!results.email?.success,
                    sms: !!results.sms?.success
                },
                metadata: {
                    resetToken: resetToken.substring(0, 10) + '...' // Store partial token for reference
                }
            });

            return {
                success: true,
                results
            };

        } catch (error) {
            console.error('Password reset notification error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async saveNotificationToDatabase(notificationData) {
        try {
            const db = getFirestore();
            
            if (!db) {
                console.log('📝 Notification would be saved to database:', {
                    userId: notificationData.userId,
                    type: notificationData.type,
                    title: notificationData.title
                });
                return { success: true, id: 'mock_' + Date.now() };
            }

            const notification = {
                ...notificationData,
                read: false,
                createdAt: new Date(),
                updatedAt: new Date()
            };

            const notificationRef = await db.collection(COLLECTIONS.NOTIFICATIONS).add(notification);
            
            return {
                success: true,
                id: notificationRef.id
            };

        } catch (error) {
            console.error('Save notification to database error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async scheduleRenewalReminders() {
        try {
            const db = getFirestore();
            
            if (!db) {
                console.log('📅 Renewal reminders would be scheduled (mock mode)');
                return { success: true, scheduled: 0 };
            }

            // Get licenses expiring in 90, 30, 7, and 1 days
            const reminderPeriods = [90, 30, 7, 1];
            let totalScheduled = 0;

            for (const days of reminderPeriods) {
                const targetDate = new Date();
                targetDate.setDate(targetDate.getDate() + days);
                
                // Set time to beginning of day for accurate comparison
                const startOfDay = new Date(targetDate);
                startOfDay.setHours(0, 0, 0, 0);
                
                const endOfDay = new Date(targetDate);
                endOfDay.setHours(23, 59, 59, 999);

                // Find licenses expiring on this date
                const licensesQuery = await db.collection(COLLECTIONS.LICENSES)
                    .where('expiryDate', '>=', startOfDay)
                    .where('expiryDate', '<=', endOfDay)
                    .get();

                for (const licenseDoc of licensesQuery.docs) {
                    const licenseData = licenseDoc.data();
                    
                    // Get user data
                    const userDoc = await db.collection(COLLECTIONS.USERS).doc(licenseData.userId).get();
                    if (!userDoc.exists) continue;
                    
                    const userData = userDoc.data();
                    
                    // Check if user wants this type of reminder
                    const reminderKey = days === 90 ? 'reminder3months' : 
                                       days === 30 ? 'reminder1month' : 
                                       days === 7 ? 'reminder1week' : 'reminder1day';
                    
                    if (userData.notificationPreferences?.[reminderKey] !== false) {
                        // Send reminder
                        await this.sendLicenseExpiryReminder(
                            { ...userData, id: licenseData.userId },
                            licenseData,
                            days
                        );
                        totalScheduled++;
                    }
                }
            }

            console.log(`📅 Scheduled ${totalScheduled} renewal reminders`);
            
            return {
                success: true,
                scheduled: totalScheduled
            };

        } catch (error) {
            console.error('Schedule renewal reminders error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async getNotificationStats() {
        try {
            const db = getFirestore();
            
            if (!db) {
                return {
                    success: true,
                    stats: {
                        total: 2341,
                        sent: 2185,
                        failed: 156,
                        byType: {
                            renewal_reminder: 1200,
                            payment_success: 800,
                            welcome: 241,
                            custom: 100
                        }
                    }
                };
            }

            // Get notification statistics from database
            const notificationsQuery = await db.collection(COLLECTIONS.NOTIFICATIONS).get();
            const total = notificationsQuery.size;

            let sent = 0;
            let failed = 0;
            const byType = {};

            notificationsQuery.forEach(doc => {
                const data = doc.data();
                
                // Count sent/failed based on sentVia
                if (data.sentVia?.email || data.sentVia?.sms) {
                    sent++;
                } else {
                    failed++;
                }

                // Count by type
                byType[data.type] = (byType[data.type] || 0) + 1;
            });

            return {
                success: true,
                stats: {
                    total,
                    sent,
                    failed,
                    byType
                }
            };

        } catch (error) {
            console.error('Get notification stats error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }
}

module.exports = new NotificationService();

