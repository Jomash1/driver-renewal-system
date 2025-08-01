const AfricasTalking = require('africastalking');

class SMSService {
    constructor() {
        this.client = null;
        this.sms = null;
        this.isConfigured = false;
        this.initializeClient();
    }

    initializeClient() {
        try {
            // Check if Africa's Talking credentials are configured
            if (!process.env.AFRICAS_TALKING_USERNAME || !process.env.AFRICAS_TALKING_API_KEY) {
                console.log('⚠️  Africa\'s Talking SMS service not configured. SMS notifications will be logged only.');
                return;
            }

            // Initialize Africa's Talking client
            this.client = AfricasTalking({
                apiKey: process.env.AFRICAS_TALKING_API_KEY,
                username: process.env.AFRICAS_TALKING_USERNAME
            });

            this.sms = this.client.SMS;
            this.isConfigured = true;
            console.log('✅ Africa\'s Talking SMS service initialized successfully');

        } catch (error) {
            console.error('❌ Africa\'s Talking SMS service initialization failed:', error.message);
            console.log('⚠️  SMS notifications will be logged only.');
            this.isConfigured = false;
        }
    }

    async sendSMS(phoneNumber, message, senderId = null) {
        try {
            // Validate phone number format
            if (!this.isValidKenyanPhone(phoneNumber)) {
                throw new Error('Invalid Kenyan phone number format');
            }

            // Truncate message if too long (SMS limit is 160 characters)
            const truncatedMessage = message.length > 160 ? message.substring(0, 157) + '...' : message;

            if (!this.isConfigured) {
                // Log SMS instead of sending
                console.log('📱 SMS would be sent:');
                console.log(`To: ${phoneNumber}`);
                console.log(`Message: ${truncatedMessage}`);
                console.log(`Sender ID: ${senderId || process.env.AFRICAS_TALKING_SENDER_ID || 'DriveLicenseKE'}`);
                
                return { 
                    success: true, 
                    messageId: 'mock_' + Date.now(),
                    cost: 'KES 1.00',
                    status: 'Success'
                };
            }

            const options = {
                to: [phoneNumber],
                message: truncatedMessage
            };

            // Add sender ID if provided or from environment
            if (senderId || process.env.AFRICAS_TALKING_SENDER_ID) {
                options.from = senderId || process.env.AFRICAS_TALKING_SENDER_ID;
            }

            const response = await this.sms.send(options);
            
            if (response.SMSMessageData && response.SMSMessageData.Recipients) {
                const recipient = response.SMSMessageData.Recipients[0];
                
                if (recipient.statusCode === 101) { // Success status code
                    console.log('✅ SMS sent successfully:', recipient.messageId);
                    
                    return {
                        success: true,
                        messageId: recipient.messageId,
                        cost: recipient.cost,
                        status: recipient.status
                    };
                } else {
                    console.error('❌ SMS sending failed:', recipient.status);
                    
                    return {
                        success: false,
                        error: recipient.status,
                        statusCode: recipient.statusCode
                    };
                }
            } else {
                throw new Error('Invalid response from Africa\'s Talking API');
            }

        } catch (error) {
            console.error('❌ SMS sending failed:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async sendWelcomeSMS(phoneNumber, userName, loginUrl, temporaryPassword = null) {
        let message = `Welcome to Driver License Kenya, ${userName}! `;
        
        if (temporaryPassword) {
            message += `Your temporary password is: ${temporaryPassword}. `;
        }
        
        message += `Login at: ${loginUrl}`;

        return await this.sendSMS(phoneNumber, message);
    }

    async sendLicenseExpirySMS(phoneNumber, userName, licenseNumber, daysUntilExpiry, renewalUrl) {
        const urgency = daysUntilExpiry <= 7 ? 'URGENT: ' : daysUntilExpiry <= 30 ? 'WARNING: ' : '';
        
        const message = `${urgency}Hello ${userName}, your license ${licenseNumber} expires in ${daysUntilExpiry} day${daysUntilExpiry !== 1 ? 's' : ''}. Renew at: ${renewalUrl}`;

        return await this.sendSMS(phoneNumber, message);
    }

    async sendPaymentConfirmationSMS(phoneNumber, userName, amount, mpesaCode) {
        const message = `Payment confirmed! Dear ${userName}, KSh ${amount.toLocaleString()} received. M-Pesa Code: ${mpesaCode}. License renewal processing. - Driver License Kenya`;

        return await this.sendSMS(phoneNumber, message);
    }

    async sendCustomSMS(phoneNumber, message, senderId = null) {
        return await this.sendSMS(phoneNumber, message, senderId);
    }

    async sendPasswordResetSMS(phoneNumber, userName, resetUrl) {
        const message = `Hello ${userName}, password reset requested for Driver License Kenya. Reset at: ${resetUrl} (expires in 24h)`;

        return await this.sendSMS(phoneNumber, message);
    }

    async sendBulkSMS(recipients, message, senderId = null) {
        try {
            const results = {
                successful: 0,
                failed: 0,
                details: []
            };

            if (!this.isConfigured) {
                console.log('📱 Bulk SMS would be sent to', recipients.length, 'recipients');
                console.log('Message:', message);
                
                // Mock bulk SMS results
                recipients.forEach(recipient => {
                    results.successful++;
                    results.details.push({
                        phoneNumber: recipient.phoneNumber,
                        success: true,
                        messageId: 'mock_' + Date.now() + '_' + Math.random()
                    });
                });

                return {
                    success: true,
                    results
                };
            }

            // Prepare phone numbers array
            const phoneNumbers = recipients.map(r => r.phoneNumber);
            
            // Validate all phone numbers
            const invalidNumbers = phoneNumbers.filter(phone => !this.isValidKenyanPhone(phone));
            if (invalidNumbers.length > 0) {
                throw new Error(`Invalid phone numbers: ${invalidNumbers.join(', ')}`);
            }

            // Truncate message if too long
            const truncatedMessage = message.length > 160 ? message.substring(0, 157) + '...' : message;

            const options = {
                to: phoneNumbers,
                message: truncatedMessage
            };

            // Add sender ID if provided or from environment
            if (senderId || process.env.AFRICAS_TALKING_SENDER_ID) {
                options.from = senderId || process.env.AFRICAS_TALKING_SENDER_ID;
            }

            const response = await this.sms.send(options);
            
            if (response.SMSMessageData && response.SMSMessageData.Recipients) {
                response.SMSMessageData.Recipients.forEach(recipient => {
                    if (recipient.statusCode === 101) {
                        results.successful++;
                        results.details.push({
                            phoneNumber: recipient.number,
                            success: true,
                            messageId: recipient.messageId,
                            cost: recipient.cost,
                            status: recipient.status
                        });
                    } else {
                        results.failed++;
                        results.details.push({
                            phoneNumber: recipient.number,
                            success: false,
                            error: recipient.status,
                            statusCode: recipient.statusCode
                        });
                    }
                });

                console.log(`📱 Bulk SMS completed: ${results.successful} successful, ${results.failed} failed`);

                return {
                    success: true,
                    results
                };
            } else {
                throw new Error('Invalid response from Africa\'s Talking API');
            }

        } catch (error) {
            console.error('❌ Bulk SMS sending failed:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async getDeliveryReports(messageIds) {
        try {
            if (!this.isConfigured) {
                console.log('📱 Delivery reports would be fetched for:', messageIds);
                return {
                    success: true,
                    reports: messageIds.map(id => ({
                        messageId: id,
                        status: 'Success',
                        phoneNumber: '+254712345678',
                        failureReason: null
                    }))
                };
            }

            const response = await this.sms.fetchMessages({
                lastReceivedId: 0 // Fetch all messages
            });

            const reports = [];
            if (response.SMSMessageData && response.SMSMessageData.Messages) {
                response.SMSMessageData.Messages.forEach(msg => {
                    if (messageIds.includes(msg.id)) {
                        reports.push({
                            messageId: msg.id,
                            status: msg.status,
                            phoneNumber: msg.from,
                            failureReason: msg.status !== 'Success' ? msg.status : null
                        });
                    }
                });
            }

            return {
                success: true,
                reports
            };

        } catch (error) {
            console.error('❌ Failed to get delivery reports:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async getAccountBalance() {
        try {
            if (!this.isConfigured) {
                return {
                    success: true,
                    balance: 'KES 1,000.00',
                    currency: 'KES'
                };
            }

            const response = await this.client.APPLICATION.fetchApplicationData();
            
            return {
                success: true,
                balance: response.UserData.balance,
                currency: 'KES'
            };

        } catch (error) {
            console.error('❌ Failed to get account balance:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Utility methods
    isValidKenyanPhone(phoneNumber) {
        // Kenya phone number format: +254XXXXXXXXX (where X is 9 digits)
        const kenyanPhoneRegex = /^\+254[0-9]{9}$/;
        return kenyanPhoneRegex.test(phoneNumber);
    }

    formatKenyanPhone(phoneNumber) {
        // Convert various formats to +254XXXXXXXXX
        let cleaned = phoneNumber.replace(/\s+/g, ''); // Remove spaces
        
        // Handle different input formats
        if (cleaned.startsWith('0')) {
            // 0712345678 -> +254712345678
            cleaned = '+254' + cleaned.substring(1);
        } else if (cleaned.startsWith('254') && !cleaned.startsWith('+254')) {
            // 254712345678 -> +254712345678
            cleaned = '+' + cleaned;
        } else if (cleaned.startsWith('7') && cleaned.length === 9) {
            // 712345678 -> +254712345678
            cleaned = '+254' + cleaned;
        }

        return this.isValidKenyanPhone(cleaned) ? cleaned : null;
    }

    getSMSCost(messageLength, recipientCount = 1) {
        // Africa's Talking SMS pricing (approximate)
        const baseCost = 1.0; // KES per SMS
        const smsCount = Math.ceil(messageLength / 160); // SMS parts
        const totalCost = baseCost * smsCount * recipientCount;
        
        return {
            smsCount,
            costPerSMS: baseCost,
            totalCost,
            currency: 'KES'
        };
    }

    getServiceStatus() {
        return {
            isConfigured: this.isConfigured,
            service: 'Africa\'s Talking',
            username: process.env.AFRICAS_TALKING_USERNAME || 'Not configured',
            senderId: process.env.AFRICAS_TALKING_SENDER_ID || 'DriveLicenseKE'
        };
    }
}

module.exports = new SMSService();

