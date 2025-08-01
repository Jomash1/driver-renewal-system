const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs').promises;

class EmailService {
    constructor() {
        this.transporter = null;
        this.isConfigured = false;
        this.initializeTransporter();
    }

    async initializeTransporter() {
        try {
            // Check if email credentials are configured
            if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
                console.log('⚠️  Email service not configured. Email notifications will be logged only.');
                return;
            }

        // Create transporter
        this.transporter = nodemailer.createTransport({
                host: process.env.EMAIL_HOST || 'smtp.gmail.com',
                port: parseInt(process.env.EMAIL_PORT) || 587,
                secure: false, // true for 465, false for other ports
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                },
                tls: {
                    rejectUnauthorized: false
                }
            });

            // Verify connection
            await this.transporter.verify();
            this.isConfigured = true;
            console.log('✅ Email service initialized successfully');

        } catch (error) {
            console.error('❌ Email service initialization failed:', error.message);
            console.log('⚠️  Email notifications will be logged only.');
            this.isConfigured = false;
        }
    }

    async sendEmail(to, subject, htmlContent, textContent = null) {
        try {
            if (!this.isConfigured) {
                // Log email instead of sending
                console.log('📧 Email would be sent:');
                console.log(`To: ${to}`);
                console.log(`Subject: ${subject}`);
                console.log(`Content: ${textContent || 'HTML content provided'}`);
                return { success: true, messageId: 'mock_' + Date.now() };
            }

            const mailOptions = {
                from: `"Driver License Kenya" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
                to: to,
                subject: subject,
                html: htmlContent
            };

            if (textContent) {
                mailOptions.text = textContent;
            }

            const info = await this.transporter.sendMail(mailOptions);
            console.log('✅ Email sent successfully:', info.messageId);
            
            return {
                success: true,
                messageId: info.messageId
            };

        } catch (error) {
            console.error('❌ Email sending failed:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async sendWelcomeEmail(userEmail, userName, userRole, temporaryPassword = null) {
        const subject = 'Welcome to Driver License Renewal System';
        
        const htmlContent = await this.generateWelcomeEmailHTML({
            userName,
            userEmail,
            userRole,
            temporaryPassword,
            loginUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}`
        });

        const textContent = this.generateWelcomeEmailText({
            userName,
            userEmail,
            userRole,
            temporaryPassword,
            loginUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}`
        });

        return await this.sendEmail(userEmail, subject, htmlContent, textContent);
    }

    async sendLicenseExpiryReminder(userEmail, userName, licenseNumber, expiryDate, daysUntilExpiry) {
        const subject = `License Expiry Reminder - ${daysUntilExpiry} days remaining`;
        
        const htmlContent = await this.generateExpiryReminderHTML({
            userName,
            licenseNumber,
            expiryDate,
            daysUntilExpiry,
            renewalUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/driver-dashboard.html`,
            paymentUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/driver-dashboard.html#payment`
        });

        const textContent = this.generateExpiryReminderText({
            userName,
            licenseNumber,
            expiryDate,
            daysUntilExpiry,
            renewalUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/driver-dashboard.html`
        });

        return await this.sendEmail(userEmail, subject, htmlContent, textContent);
    }

    async sendPaymentConfirmation(userEmail, userName, amount, mpesaCode, licenseNumber) {
        const subject = 'Payment Confirmation - License Renewal';
        
        const htmlContent = await this.generatePaymentConfirmationHTML({
            userName,
            amount,
            mpesaCode,
            licenseNumber,
            dashboardUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/driver-dashboard.html`
        });

        const textContent = this.generatePaymentConfirmationText({
            userName,
            amount,
            mpesaCode,
            licenseNumber
        });

        return await this.sendEmail(userEmail, subject, htmlContent, textContent);
    }

    async sendCustomNotification(userEmail, userName, title, message) {
        const subject = title;
        
        const htmlContent = await this.generateCustomNotificationHTML({
            userName,
            title,
            message,
            dashboardUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/driver-dashboard.html`
        });

        const textContent = this.generateCustomNotificationText({
            userName,
            title,
            message
        });

        return await this.sendEmail(userEmail, subject, htmlContent, textContent);
    }

    async sendPasswordReset(userEmail, userName, resetToken) {
        const subject = 'Password Reset Request';
        
        const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password.html?token=${resetToken}`;
        
        const htmlContent = await this.generatePasswordResetHTML({
            userName,
            resetUrl,
            expiryHours: 24
        });

        const textContent = this.generatePasswordResetText({
            userName,
            resetUrl,
            expiryHours: 24
        });

        return await this.sendEmail(userEmail, subject, htmlContent, textContent);
    }

    // HTML Email Templates
    async generateWelcomeEmailHTML(data) {
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Welcome to Driver License Renewal System</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #fff; padding: 20px; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #000000, #006B3F, #CE1126); color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; margin: -20px -20px 20px -20px; }
                .logo { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
                .content { padding: 20px 0; }
                .button { display: inline-block; background-color: #006B3F; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; text-align: center; }
                .credentials { background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #006B3F; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="logo">🇰🇪 Driver License Kenya</div>
                    <p>Digital License Renewal System</p>
                </div>
                
                <div class="content">
                    <h2>Welcome, ${data.userName}!</h2>
                    
                    <p>Your account has been successfully created in the Driver License Renewal System. You can now manage your license renewals, receive notifications, and make payments online.</p>
                    
                    <div class="credentials">
                        <h3>Your Account Details:</h3>
                        <p><strong>Email:</strong> ${data.userEmail}</p>
                        <p><strong>Role:</strong> ${data.userRole === 'driver' ? 'Driver' : 'Administrator'}</p>
                        ${data.temporaryPassword ? `<p><strong>Temporary Password:</strong> ${data.temporaryPassword}</p>
                        <p style="color: #CE1126;"><strong>Important:</strong> Please change your password after first login.</p>` : ''}
                    </div>
                    
                    <p>Click the button below to access your dashboard:</p>
                    
                    <a href="${data.loginUrl}" class="button">Access Dashboard</a>
                    
                    <h3>What you can do:</h3>
                    <ul>
                        <li>View your license information and expiry dates</li>
                        <li>Receive renewal reminders via email and SMS</li>
                        <li>Make secure payments using M-Pesa</li>
                        <li>Track your payment history</li>
                        <li>Update your notification preferences</li>
                    </ul>
                    
                    <p>If you have any questions or need assistance, please contact our support team.</p>
                </div>
                
                <div class="footer">
                    <p>Driver License Renewal System - Kenya</p>
                    <p>This is an automated message. Please do not reply to this email.</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    async generateExpiryReminderHTML(data) {
        const urgencyColor = data.daysUntilExpiry <= 7 ? '#CE1126' : data.daysUntilExpiry <= 30 ? '#FFA500' : '#006B3F';
        
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>License Expiry Reminder</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #fff; padding: 20px; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #000000, #006B3F, #CE1126); color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; margin: -20px -20px 20px -20px; }
                .logo { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
                .content { padding: 20px 0; }
                .alert { background-color: ${urgencyColor}; color: white; padding: 15px; border-radius: 5px; margin: 15px 0; text-align: center; font-weight: bold; }
                .license-info { background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #006B3F; }
                .button { display: inline-block; background-color: #006B3F; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 10px 5px; }
                .button.urgent { background-color: #CE1126; }
                .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; text-align: center; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="logo">🇰🇪 Driver License Kenya</div>
                    <p>License Expiry Reminder</p>
                </div>
                
                <div class="content">
                    <h2>Hello ${data.userName},</h2>
                    
                    <div class="alert">
                        ⚠️ Your driver's license expires in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}!
                    </div>
                    
                    <div class="license-info">
                        <h3>License Information:</h3>
                        <p><strong>License Number:</strong> ${data.licenseNumber}</p>
                        <p><strong>Expiry Date:</strong> ${new Date(data.expiryDate).toLocaleDateString('en-GB')}</p>
                        <p><strong>Days Remaining:</strong> ${data.daysUntilExpiry}</p>
                    </div>
                    
                    <p>To avoid any inconvenience and potential penalties, please renew your license as soon as possible.</p>
                    
                    <h3>Renewal Process:</h3>
                    <ol>
                        <li>Log in to your dashboard</li>
                        <li>Verify your license information</li>
                        <li>Make payment using M-Pesa (KSh 3,000)</li>
                        <li>Receive your renewal confirmation</li>
                    </ol>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${data.renewalUrl}" class="button ${data.daysUntilExpiry <= 7 ? 'urgent' : ''}">Renew License Now</a>
                        <a href="${data.paymentUrl}" class="button">Make Payment</a>
                    </div>
                    
                    ${data.daysUntilExpiry <= 7 ? 
                        '<p style="color: #CE1126; font-weight: bold;">⚠️ URGENT: Your license expires very soon. Renew immediately to avoid penalties.</p>' :
                        data.daysUntilExpiry <= 30 ?
                        '<p style="color: #FFA500; font-weight: bold;">⚠️ WARNING: Your license expires within 30 days. Please renew soon.</p>' :
                        '<p style="color: #006B3F;">ℹ️ This is a friendly reminder to renew your license before it expires.</p>'
                    }
                </div>
                
                <div class="footer">
                    <p>Driver License Renewal System - Kenya</p>
                    <p>This is an automated reminder. Please do not reply to this email.</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    async generatePaymentConfirmationHTML(data) {
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Payment Confirmation</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #fff; padding: 20px; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #000000, #006B3F, #CE1126); color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; margin: -20px -20px 20px -20px; }
                .logo { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
                .content { padding: 20px 0; }
                .success { background-color: #d4edda; color: #155724; padding: 15px; border-radius: 5px; margin: 15px 0; text-align: center; font-weight: bold; border: 1px solid #c3e6cb; }
                .payment-details { background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #006B3F; }
                .button { display: inline-block; background-color: #006B3F; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; text-align: center; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="logo">🇰🇪 Driver License Kenya</div>
                    <p>Payment Confirmation</p>
                </div>
                
                <div class="content">
                    <h2>Payment Successful!</h2>
                    
                    <div class="success">
                        ✅ Your payment has been processed successfully
                    </div>
                    
                    <p>Dear ${data.userName},</p>
                    
                    <p>Thank you for your payment. Your license renewal fee has been successfully processed.</p>
                    
                    <div class="payment-details">
                        <h3>Payment Details:</h3>
                        <p><strong>Amount Paid:</strong> KSh ${data.amount.toLocaleString()}</p>
                        <p><strong>M-Pesa Code:</strong> ${data.mpesaCode}</p>
                        <p><strong>License Number:</strong> ${data.licenseNumber}</p>
                        <p><strong>Payment Date:</strong> ${new Date().toLocaleDateString('en-GB')}</p>
                        <p><strong>Transaction Status:</strong> Completed</p>
                    </div>
                    
                    <h3>What's Next?</h3>
                    <ul>
                        <li>Your license renewal is being processed</li>
                        <li>You will receive an SMS confirmation shortly</li>
                        <li>Your new license validity period will be updated in your dashboard</li>
                        <li>Keep this email as proof of payment</li>
                    </ul>
                    
                    <p>You can view your updated license information and payment history in your dashboard.</p>
                    
                    <a href="${data.dashboardUrl}" class="button">View Dashboard</a>
                    
                    <p>If you have any questions about your payment or renewal, please contact our support team.</p>
                </div>
                
                <div class="footer">
                    <p>Driver License Renewal System - Kenya</p>
                    <p>This is an automated confirmation. Please do not reply to this email.</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    async generateCustomNotificationHTML(data) {
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${data.title}</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #fff; padding: 20px; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #000000, #006B3F, #CE1126); color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; margin: -20px -20px 20px -20px; }
                .logo { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
                .content { padding: 20px 0; }
                .message { background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #006B3F; }
                .button { display: inline-block; background-color: #006B3F; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; text-align: center; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="logo">🇰🇪 Driver License Kenya</div>
                    <p>Important Notification</p>
                </div>
                
                <div class="content">
                    <h2>${data.title}</h2>
                    
                    <p>Dear ${data.userName},</p>
                    
                    <div class="message">
                        ${data.message.replace(/\n/g, '<br>')}
                    </div>
                    
                    <p>For more information or to take action, please visit your dashboard.</p>
                    
                    <a href="${data.dashboardUrl}" class="button">Go to Dashboard</a>
                </div>
                
                <div class="footer">
                    <p>Driver License Renewal System - Kenya</p>
                    <p>This is an automated notification. Please do not reply to this email.</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    async generatePasswordResetHTML(data) {
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Password Reset Request</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
                .container { max-width: 600px; margin: 0 auto; background-color: #fff; padding: 20px; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.1); }
                .header { background: linear-gradient(135deg, #000000, #006B3F, #CE1126); color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; margin: -20px -20px 20px -20px; }
                .logo { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
                .content { padding: 20px 0; }
                .warning { background-color: #fff3cd; color: #856404; padding: 15px; border-radius: 5px; margin: 15px 0; border: 1px solid #ffeaa7; }
                .button { display: inline-block; background-color: #006B3F; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
                .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; text-align: center; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="logo">🇰🇪 Driver License Kenya</div>
                    <p>Password Reset Request</p>
                </div>
                
                <div class="content">
                    <h2>Password Reset Request</h2>
                    
                    <p>Dear ${data.userName},</p>
                    
                    <p>We received a request to reset your password for your Driver License Renewal System account.</p>
                    
                    <div class="warning">
                        ⚠️ If you did not request this password reset, please ignore this email. Your password will remain unchanged.
                    </div>
                    
                    <p>To reset your password, click the button below:</p>
                    
                    <a href="${data.resetUrl}" class="button">Reset Password</a>
                    
                    <p>Or copy and paste this link into your browser:</p>
                    <p style="word-break: break-all; color: #666;">${data.resetUrl}</p>
                    
                    <p><strong>Important:</strong> This link will expire in ${data.expiryHours} hours for security reasons.</p>
                    
                    <h3>Security Tips:</h3>
                    <ul>
                        <li>Choose a strong password with at least 8 characters</li>
                        <li>Include uppercase and lowercase letters, numbers, and symbols</li>
                        <li>Don't use personal information in your password</li>
                        <li>Don't share your password with anyone</li>
                    </ul>
                </div>
                
                <div class="footer">
                    <p>Driver License Renewal System - Kenya</p>
                    <p>This is an automated message. Please do not reply to this email.</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    // Text Email Templates (fallback for HTML)
    generateWelcomeEmailText(data) {
        return `
Welcome to Driver License Renewal System!

Hello ${data.userName},

Your account has been successfully created in the Driver License Renewal System.

Account Details:
- Email: ${data.userEmail}
- Role: ${data.userRole === 'driver' ? 'Driver' : 'Administrator'}
${data.temporaryPassword ? `- Temporary Password: ${data.temporaryPassword}\n- IMPORTANT: Please change your password after first login.` : ''}

Access your dashboard: ${data.loginUrl}

What you can do:
- View your license information and expiry dates
- Receive renewal reminders via email and SMS
- Make secure payments using M-Pesa
- Track your payment history
- Update your notification preferences

If you have any questions, please contact our support team.

Driver License Renewal System - Kenya
        `;
    }

    generateExpiryReminderText(data) {
        return `
License Expiry Reminder

Hello ${data.userName},

Your driver's license expires in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}!

License Information:
- License Number: ${data.licenseNumber}
- Expiry Date: ${new Date(data.expiryDate).toLocaleDateString('en-GB')}
- Days Remaining: ${data.daysUntilExpiry}

To avoid penalties, please renew your license as soon as possible.

Renewal Process:
1. Log in to your dashboard
2. Verify your license information
3. Make payment using M-Pesa (KSh 3,000)
4. Receive your renewal confirmation

Renew now: ${data.renewalUrl}

Driver License Renewal System - Kenya
        `;
    }

    generatePaymentConfirmationText(data) {
        return `
Payment Confirmation

Dear ${data.userName},

Your payment has been processed successfully!

Payment Details:
- Amount Paid: KSh ${data.amount.toLocaleString()}
- M-Pesa Code: ${data.mpesaCode}
- License Number: ${data.licenseNumber}
- Payment Date: ${new Date().toLocaleDateString('en-GB')}
- Status: Completed

Your license renewal is being processed. You will receive an SMS confirmation shortly.

Driver License Renewal System - Kenya
        `;
    }

    generateCustomNotificationText(data) {
        return `
${data.title}

Dear ${data.userName},

${data.message}

For more information, please visit your dashboard.

Driver License Renewal System - Kenya
        `;
    }

    generatePasswordResetText(data) {
        return `
Password Reset Request

Dear ${data.userName},

We received a request to reset your password for your Driver License Renewal System account.

If you did not request this, please ignore this email.

To reset your password, visit: ${data.resetUrl}

This link will expire in ${data.expiryHours} hours.

Driver License Renewal System - Kenya
        `;
    }
}

module.exports = new EmailService();

