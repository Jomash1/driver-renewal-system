# Driver License Renewal System - Deployment Guide

## System Overview

This is a complete, production-ready Driver License Renewal Notification System built for Kenya with:
- **Frontend:** HTML/CSS/JavaScript with Kenyan theme
- **Backend:** Node.js/Express with comprehensive APIs
- **Database:** Firebase Firestore
- **Notifications:** Email (Gmail) + SMS (Africa's Talking)
- **Payments:** M-Pesa STK Push integration
- **Authentication:** JWT-based with role management

## Prerequisites

### 1. Firebase Setup
- Project ID: `renewal-9af7b`
- Service account configured
- **REQUIRED:** Enable Firestore API at: https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=renewal-9af7b

### 2. Gmail Configuration (for Email Notifications)
- Gmail account with 2FA enabled
- App-specific password generated
- SMTP access enabled

### 3. Africa's Talking Setup (for SMS)
- Account created at https://africastalking.com
- Username and API key obtained
- SMS credits loaded

### 4. M-Pesa Integration (for Payments)
- Safaricom Developer Portal account
- STK Push credentials obtained
- Callback URL configured

## Environment Configuration

### Backend Environment Variables (.env)

```bash
# Environment
NODE_ENV=production
PORT=3000
FRONTEND_URL=http://localhost:3000

# Firebase Configuration
FIREBASE_PROJECT_ID=renewal-9af7b
FIREBASE_SERVICE_ACCOUNT_PATH=./config/firebase-service-account.json

# Email Configuration (Gmail)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_gmail_address@gmail.com
EMAIL_PASS=your_16_character_app_password
EMAIL_FROM=your_gmail_address@gmail.com

# Africa's Talking SMS Configuration
AFRICAS_TALKING_USERNAME=your_username
AFRICAS_TALKING_API_KEY=your_api_key
AFRICAS_TALKING_SENDER_ID=DriveLicenseKE

# M-Pesa Configuration
MPESA_ENVIRONMENT=sandbox  # or 'production'
MPESA_CONSUMER_KEY=your_consumer_key
MPESA_CONSUMER_SECRET=your_consumer_secret
MPESA_BUSINESS_SHORTCODE=your_shortcode
MPESA_PASSKEY=your_passkey
MPESA_CALLBACK_URL=https://yourdomain.com/api/payments/mpesa/callback

# Security
JWT_SECRET=your_super_secure_jwt_secret_key_minimum_32_characters
JWT_EXPIRE=7d
BCRYPT_SALT_ROUNDS=12
```

## Installation & Setup

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Firebase
- Place `firebase-service-account.json` in `backend/config/`
- Enable Firestore API in Google Cloud Console
- Wait 2-3 minutes for API propagation

### 3. Configure Services
- Update `.env` file with all credentials
- Test each service configuration

### 4. Start the System

```bash
# Development
npm run dev

# Production
npm start
```

## System Features

### Frontend Features
- ✅ Kenyan-themed landing page with Nairobi skyline
- ✅ User authentication (login/register) with validation
- ✅ Driver dashboard with license management
- ✅ Admin dashboard with system management
- ✅ Responsive design for mobile/desktop
- ✅ Professional UI with Kenyan flag colors

### Backend API Endpoints

#### Authentication (`/api/auth`)
- `POST /register` - User registration
- `POST /login` - User login
- `POST /forgot-password` - Password reset
- `GET /verify` - Token verification

#### Driver APIs (`/api/driver`)
- `GET /profile` - Get driver profile
- `GET /dashboard` - Dashboard data
- `PUT /license` - Update license info
- `PUT /preferences` - Notification settings
- `GET /notifications` - Get notifications

#### Admin APIs (`/api/admin`)
- `GET /dashboard` - Admin dashboard stats
- `GET /drivers` - Manage drivers
- `POST /drivers` - Add new driver
- `POST /notifications/bulk` - Send bulk notifications
- `PUT /settings` - System settings

#### Payment APIs (`/api/payments`)
- `POST /mpesa` - Initiate M-Pesa payment
- `GET /status/:id` - Check payment status
- `POST /mpesa/callback` - M-Pesa callback
- `GET /history` - Payment history
- `GET /admin/all` - Admin payment view

#### SMS APIs (`/api/sms`)
- `POST /send` - Send individual SMS
- `POST /bulk` - Send bulk SMS
- `GET /balance` - Check SMS balance
- `POST /validate-phone` - Validate phone numbers

#### Notification APIs (`/api/notifications`)
- `POST /send` - Send notification
- `GET /my` - User notifications
- `DELETE /:id` - Delete notification
- `GET /stats` - Notification statistics

### Automated Features
- ✅ Daily license expiry reminders (9:00 AM Kenya time)
- ✅ Weekly admin summaries (Mondays 8:00 AM)
- ✅ Monthly database cleanup (1st of month 2:00 AM)
- ✅ Automatic payment confirmations
- ✅ Welcome notifications for new users

## Database Structure

### Collections in Firestore

#### Users Collection
```javascript
{
  name: "John Kamau",
  email: "john@example.com",
  phone: "+254712345678",
  idNumber: "12345678",
  role: "driver", // or "admin"
  password: "hashed_password",
  isActive: true,
  emailVerified: true,
  createdAt: timestamp,
  notificationPreferences: {
    emailNotifications: true,
    smsNotifications: true,
    reminderFrequency: "weekly"
  }
}
```

#### Licenses Collection
```javascript
{
  userId: "user_id",
  licenseNumber: "DL123456789",
  expiryDate: timestamp,
  issueDate: timestamp,
  category: "B",
  status: "active",
  renewalHistory: []
}
```

#### Payments Collection
```javascript
{
  userId: "user_id",
  amount: 3000,
  status: "completed",
  mpesaReceiptNumber: "QA12345678",
  checkoutRequestId: "ws_CO_123456789",
  phoneNumber: "+254712345678",
  description: "License Renewal Fee",
  createdAt: timestamp,
  completedAt: timestamp
}
```

## Default Admin Account

After first startup, a default admin account is created:
- **Email:** admin@drivelicense.co.ke
- **Password:** admin123
- **Role:** admin

**IMPORTANT:** Change this password immediately after first login!

## Testing Checklist

### Frontend Testing
- [ ] Landing page loads correctly
- [ ] Login/Register modals work
- [ ] Navigation functions properly
- [ ] Forms validate correctly
- [ ] Mobile responsiveness works

### Backend Testing
- [ ] Server starts without errors
- [ ] All API endpoints respond
- [ ] Authentication works
- [ ] Database connections established
- [ ] Services initialize properly

### Integration Testing
- [ ] User registration flow
- [ ] Login and dashboard access
- [ ] Payment initiation
- [ ] Notification sending
- [ ] Admin functions

## Production Deployment

### 1. Server Requirements
- Node.js 18+ 
- PM2 for process management
- Nginx for reverse proxy
- SSL certificate
- Firewall configuration

### 2. Environment Setup
```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start server.js --name "driver-license-system"

# Save PM2 configuration
pm2 save
pm2 startup
```

### 3. Nginx Configuration
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 4. SSL Setup
```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d yourdomain.com
```

## Monitoring & Maintenance

### Log Files
- Application logs: PM2 logs
- Access logs: Nginx logs
- Error tracking: Console output

### Database Maintenance
- Automatic cleanup runs monthly
- Manual backup recommended weekly
- Monitor Firestore usage and costs

### Service Monitoring
- Check SMS balance regularly
- Monitor M-Pesa transaction limits
- Verify email delivery rates

## Troubleshooting

### Common Issues

1. **Firestore Permission Denied**
   - Enable Firestore API in Google Cloud Console
   - Wait 2-3 minutes for propagation

2. **Email Not Sending**
   - Verify Gmail app password
   - Check 2FA is enabled
   - Confirm SMTP settings

3. **SMS Not Sending**
   - Check Africa's Talking balance
   - Verify API credentials
   - Confirm phone number format

4. **M-Pesa Issues**
   - Verify sandbox/production mode
   - Check callback URL accessibility
   - Confirm credentials are correct

### Support Contacts
- Firebase: Google Cloud Support
- Africa's Talking: support@africastalking.com
- M-Pesa: Safaricom Developer Support

## Security Considerations

- JWT tokens expire in 7 days
- Passwords hashed with bcrypt (12 rounds)
- Rate limiting on API endpoints
- Input validation and sanitization
- CORS properly configured
- Environment variables for sensitive data

## License & Credits

This system was built specifically for Kenyan driver license renewal management with local integrations and compliance considerations.

---

**System Status:** Production Ready ✅
**Last Updated:** July 28, 2025
**Version:** 1.0.0

