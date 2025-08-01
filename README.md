# Driver License Renewal Notification System

This is a comprehensive Driver License Renewal Notification System designed for Kenyan drivers, featuring user authentication, admin/driver dashboards, real-time notifications via email and SMS, and M-Pesa integration.

## Features

-   **Frontend:** Kenyan-themed landing page, user authentication (login/register), driver and admin dashboards, responsive design.
-   **Backend:** Node.js/Express with RESTful APIs, Firebase Firestore integration.
-   **Notifications:** Automated email notifications via Gmail (NodeMailer) and SMS notifications via Africa's Talking.
-   **Payments:** M-Pesa STK Push integration (sandbox/production).
-   **Authentication:** Secure JWT-based authentication with role-based access control.
-   **Automated Tasks:** Scheduled reminders for license expiry, weekly admin summaries, monthly data cleanup.

## Project Structure

```
driver-license-renewal-system/
├── backend/                # Node.js Express backend
│   ├── config/             # Firebase and other configurations
│   ├── routes/             # API routes (auth, driver, admin, payments, sms, notifications)
│   ├── services/           # Email, SMS, M-Pesa services
│   ├── utils/              # Authentication, error handling, utilities
│   ├── jobs/               # Scheduled tasks
│   ├── .env.example        # Environment variables template
│   ├── .env                # Your actual environment variables (sensitive)
│   ├── server.js           # Main server file
│   └── package.json        # Node.js dependencies
├── frontend/               # Plain HTML, CSS, JavaScript frontend
│   ├── public/             # Static assets (HTML, CSS, JS, images)
│   └── index.html          # Landing page
├── DEPLOYMENT_GUIDE.md     # Detailed deployment and setup guide
├── README.md               # This file
└── todo.md                 # Task progress tracking
```

## Getting Started (Local Setup)

Follow these steps to set up and run the project on your local machine.

### Prerequisites

-   Node.js (v18 or higher) and npm installed.
-   A Firebase Project with Firestore enabled.
-   Gmail account with App Password for email notifications.
-   Africa's Talking account for SMS notifications.
-   Safaricom Developer Portal account for M-Pesa integration (sandbox credentials).

### 1. Clone the Repository

```bash
git clone <repository-url>
cd driver-license-renewal-system
```

### 2. Backend Setup

Navigate to the `backend` directory:

```bash
cd backend
```

**Install Dependencies:**

```bash
npm install
```

**Configure Environment Variables:**

Copy the `.env.example` file to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Edit the `.env` file with your actual credentials:

```
# Environment
NODE_ENV=development # Use 'development' for local testing
PORT=3000
FRONTEND_URL=http://localhost:3000

# Firebase Configuration
FIREBASE_PROJECT_ID=your_firebase_project_id
FIREBASE_PRIVATE_KEY_ID=your_firebase_private_key_id
FIREBASE_PRIVATE_KEY="your_firebase_private_key" # Ensure this is correctly formatted with newlines escaped if needed
FIREBASE_CLIENT_EMAIL=your_firebase_client_email
FIREBASE_CLIENT_ID=your_firebase_client_id
FIREBASE_SERVICE_ACCOUNT_PATH=./config/firebase-service-account.json # Ensure your service account JSON file is in backend/config/

# Email Configuration (Gmail)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_gmail_address@gmail.com
EMAIL_PASS=your_16_character_app_password
EMAIL_FROM=your_gmail_address@gmail.com

# Africa's Talking SMS Configuration
AFRICAS_TALKING_USERNAME=your_africas_talking_username
AFRICAS_TALKING_API_KEY=your_africas_talking_api_key
AFRICAS_TALKING_SENDER_ID=DriveLicenseKE

# M-Pesa Configuration (Sandbox for local testing)
MPESA_ENVIRONMENT=sandbox
MPESA_CONSUMER_KEY=your_mpesa_consumer_key
MPESA_CONSUMER_SECRET=your_mpesa_consumer_secret
MPESA_BUSINESS_SHORTCODE=174379 # Common sandbox shortcode
MPESA_PASSKEY=your_mpesa_passkey # Common sandbox passkey: bfb279f9aa9bdbcf158e97dd71a467b2e0c972eece14bb8a68c3fa8494bcedbd
MPESA_CALLBACK_URL=https://your-ngrok-url.ngrok.io/api/payments/mpesa/callback # Use ngrok for local testing

# JWT Configuration
JWT_SECRET=your_super_secure_jwt_secret_key_here_make_it_long_and_random
JWT_EXPIRE=7d

# Security Configuration
BCRYPT_SALT_ROUNDS=12
```

**Firebase Service Account:**

Place your Firebase service account JSON file (e.g., `renewal-9af7b-firebase-adminsdk-fbsvc-01fd6e8aaf.json`) into the `backend/config/` directory. Rename it to `firebase-service-account.json` or update the `FIREBASE_SERVICE_ACCOUNT_PATH` in your `.env` file accordingly.

**Enable Firestore API:**

Ensure the Firestore API is enabled for your Firebase project. Visit `https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=YOUR_FIREBASE_PROJECT_ID` and click "Enable".

**Start the Backend Server:**

```bash
npm start
```

The server should start on `http://localhost:3000`.

### 3. Frontend Setup

The frontend is a plain HTML/CSS/JavaScript application served directly by the Node.js backend. No separate setup is required for the frontend.

### 4. Access the Application

Open your web browser and navigate to:

```
http://localhost:3000
```

### 5. Default Admin Account

Upon the first successful run of the backend server with Firebase connected, a default admin user will be created:

-   **Email:** `admin@drivelicense.co.ke`
-   **Password:** `admin123`

**IMPORTANT:** Change this password immediately after your first login!

## Detailed Deployment Guide

For more detailed information on deployment, advanced configurations, troubleshooting, and API documentation, please refer to the `DEPLOYMENT_GUIDE.md` file in the root directory of this project.

## Testing

Refer to the "Testing Checklist" section in `DEPLOYMENT_GUIDE.md` for a comprehensive list of items to test.

## Support

If you encounter any issues, please refer to the "Troubleshooting" section in `DEPLOYMENT_GUIDE.md` or contact support.

