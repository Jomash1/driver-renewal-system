const cron = require('node-cron');
const notificationService = require('../services/notificationService');

class ReminderScheduler {
    constructor() {
        this.isRunning = false;
        this.jobs = [];
    }

    start() {
        if (this.isRunning) {
            console.log('⚠️  Reminder scheduler is already running');
            return;
        }

        console.log('🕐 Starting reminder scheduler...');

        // Schedule daily reminder check at 9:00 AM
        const dailyReminderJob = cron.schedule('0 9 * * *', async () => {
            console.log('🔔 Running daily reminder check...');
            try {
                const result = await notificationService.scheduleRenewalReminders();
                console.log(`✅ Daily reminder check completed. Sent ${result.scheduled || 0} reminders.`);
            } catch (error) {
                console.error('❌ Daily reminder check failed:', error);
            }
        }, {
            scheduled: false,
            timezone: 'Africa/Nairobi'
        });

        // Schedule weekly summary at 8:00 AM on Mondays
        const weeklySummaryJob = cron.schedule('0 8 * * 1', async () => {
            console.log('📊 Running weekly summary...');
            try {
                await this.sendWeeklySummary();
                console.log('✅ Weekly summary completed.');
            } catch (error) {
                console.error('❌ Weekly summary failed:', error);
            }
        }, {
            scheduled: false,
            timezone: 'Africa/Nairobi'
        });

        // Schedule monthly cleanup at 2:00 AM on the 1st of each month
        const monthlyCleanupJob = cron.schedule('0 2 1 * *', async () => {
            console.log('🧹 Running monthly cleanup...');
            try {
                await this.performMonthlyCleanup();
                console.log('✅ Monthly cleanup completed.');
            } catch (error) {
                console.error('❌ Monthly cleanup failed:', error);
            }
        }, {
            scheduled: false,
            timezone: 'Africa/Nairobi'
        });

        // Start all jobs
        dailyReminderJob.start();
        weeklySummaryJob.start();
        monthlyCleanupJob.start();

        this.jobs = [dailyReminderJob, weeklySummaryJob, monthlyCleanupJob];
        this.isRunning = true;

        console.log('✅ Reminder scheduler started successfully');
        console.log('📅 Scheduled jobs:');
        console.log('  - Daily reminders: 9:00 AM (Africa/Nairobi)');
        console.log('  - Weekly summary: 8:00 AM Mondays (Africa/Nairobi)');
        console.log('  - Monthly cleanup: 2:00 AM 1st of month (Africa/Nairobi)');
    }

    stop() {
        if (!this.isRunning) {
            console.log('⚠️  Reminder scheduler is not running');
            return;
        }

        console.log('🛑 Stopping reminder scheduler...');

        // Stop all jobs
        this.jobs.forEach(job => {
            if (job) {
                job.stop();
            }
        });

        this.jobs = [];
        this.isRunning = false;

        console.log('✅ Reminder scheduler stopped');
    }

    async sendWeeklySummary() {
        try {
            const { getFirestore, COLLECTIONS } = require('../config/firebase');
            const db = getFirestore();
            
            if (!db) {
                console.log('📊 Weekly summary would be generated (mock mode)');
                return;
            }

            // Get statistics for the past week
            const oneWeekAgo = new Date();
            oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

            // Get new registrations
            const newUsersQuery = await db.collection(COLLECTIONS.USERS)
                .where('createdAt', '>=', oneWeekAgo)
                .where('role', '==', 'driver')
                .get();
            const newUsers = newUsersQuery.size;

            // Get payments
            const paymentsQuery = await db.collection(COLLECTIONS.PAYMENTS)
                .where('createdAt', '>=', oneWeekAgo)
                .where('status', '==', 'completed')
                .get();
            
            let totalRevenue = 0;
            paymentsQuery.forEach(doc => {
                totalRevenue += doc.data().amount;
            });

            // Get notifications sent
            const notificationsQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
                .where('createdAt', '>=', oneWeekAgo)
                .get();
            const notificationsSent = notificationsQuery.size;

            // Get licenses expiring next week
            const nextWeek = new Date();
            nextWeek.setDate(nextWeek.getDate() + 7);
            
            const expiringQuery = await db.collection(COLLECTIONS.LICENSES)
                .where('expiryDate', '<=', nextWeek)
                .where('expiryDate', '>', new Date())
                .get();
            const expiringLicenses = expiringQuery.size;

            // Get admin users to send summary to
            const adminQuery = await db.collection(COLLECTIONS.USERS)
                .where('role', '==', 'admin')
                .where('isActive', '==', true)
                .get();

            const summaryMessage = `
Weekly System Summary:

📊 Statistics for the past week:
• New driver registrations: ${newUsers}
• Successful payments: ${paymentsQuery.size}
• Total revenue: KSh ${totalRevenue.toLocaleString()}
• Notifications sent: ${notificationsSent}

⚠️ Upcoming:
• Licenses expiring next week: ${expiringLicenses}

System is operating normally. All scheduled reminders are being sent automatically.
            `.trim();

            // Send summary to all admins
            for (const adminDoc of adminQuery.docs) {
                const adminData = adminDoc.data();
                try {
                    await notificationService.sendCustomNotification(
                        { ...adminData, id: adminDoc.id },
                        'Weekly System Summary',
                        summaryMessage,
                        true, // Send email
                        false // Don't send SMS for summary
                    );
                } catch (error) {
                    console.error(`Failed to send summary to admin ${adminData.email}:`, error);
                }
            }

            console.log(`📊 Weekly summary sent to ${adminQuery.size} administrators`);

        } catch (error) {
            console.error('Weekly summary error:', error);
            throw error;
        }
    }

    async performMonthlyCleanup() {
        try {
            const { getFirestore, COLLECTIONS } = require('../config/firebase');
            const db = getFirestore();
            
            if (!db) {
                console.log('🧹 Monthly cleanup would be performed (mock mode)');
                return;
            }

            let cleanedCount = 0;

            // Clean up old read notifications (older than 6 months)
            const sixMonthsAgo = new Date();
            sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

            const oldNotificationsQuery = await db.collection(COLLECTIONS.NOTIFICATIONS)
                .where('read', '==', true)
                .where('createdAt', '<', sixMonthsAgo)
                .get();

            if (!oldNotificationsQuery.empty) {
                const batch = db.batch();
                oldNotificationsQuery.forEach(doc => {
                    batch.delete(doc.ref);
                });
                await batch.commit();
                cleanedCount += oldNotificationsQuery.size;
                console.log(`🗑️  Cleaned up ${oldNotificationsQuery.size} old notifications`);
            }

            // Clean up failed payment records (older than 3 months)
            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

            const failedPaymentsQuery = await db.collection(COLLECTIONS.PAYMENTS)
                .where('status', '==', 'failed')
                .where('createdAt', '<', threeMonthsAgo)
                .get();

            if (!failedPaymentsQuery.empty) {
                const batch = db.batch();
                failedPaymentsQuery.forEach(doc => {
                    batch.delete(doc.ref);
                });
                await batch.commit();
                cleanedCount += failedPaymentsQuery.size;
                console.log(`🗑️  Cleaned up ${failedPaymentsQuery.size} old failed payments`);
            }

            console.log(`🧹 Monthly cleanup completed. Cleaned ${cleanedCount} records.`);

        } catch (error) {
            console.error('Monthly cleanup error:', error);
            throw error;
        }
    }

    // Manual trigger for testing
    async triggerDailyReminders() {
        console.log('🔔 Manually triggering daily reminders...');
        try {
            const result = await notificationService.scheduleRenewalReminders();
            console.log(`✅ Manual reminder check completed. Sent ${result.scheduled || 0} reminders.`);
            return result;
        } catch (error) {
            console.error('❌ Manual reminder check failed:', error);
            throw error;
        }
    }

    getStatus() {
        return {
            isRunning: this.isRunning,
            activeJobs: this.jobs.length,
            nextRun: this.isRunning ? {
                dailyReminders: '9:00 AM daily',
                weeklySummary: '8:00 AM Mondays',
                monthlyCleanup: '2:00 AM 1st of month'
            } : null
        };
    }
}

module.exports = new ReminderScheduler();

