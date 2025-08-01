const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const driverRoutes = require('./routes/driver');
const adminRoutes = require('./routes/admin');
const paymentRoutes = require('./routes/payments');
const notificationRoutes = require('./routes/notifications');
const smsRoutes = require('./routes/sms');

// Import middleware
const errorHandler = require('./utils/errorHandler');
const { initializeFirebase } = require('./config/firebase');
const reminderScheduler = require('./jobs/reminderScheduler');

// Initialize Express app
const app = express();

// Initialize Firebase
initializeFirebase();

// Security middleware (Content Security Policy)
// IMPORTANT: 'unsafe-inline' and 'unsafe-eval' are added here for development convenience.
// For production, it's highly recommended to use hashes or nonces for inline scripts/styles,
// and to eliminate 'unsafe-eval' if possible for better security.
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
            scriptSrc: ["'self'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com", "'unsafe-eval'"], // Added 'unsafe-eval'
            scriptSrcAttr: ["'self'", "'unsafe-inline'"], // Allows inline event handlers like onclick="..."
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "http://localhost:3000"] // Allow connections to your own backend
        }
    }
}));

// CORS configuration
const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        
        const allowedOrigins = [
            process.env.FRONTEND_URL || 'http://localhost:8080',
            'http://localhost:3000',
            'http://127.0.0.1:8080',
            'http://127.0.0.1:3000'
        ];
        
        // Allow dynamic localhost origins during development
        if (allowedOrigins.indexOf(origin) !== -1 || origin.startsWith('http://localhost')) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: {
        error: 'Too many requests from this IP, please try again later.'
    }
});

app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
} else {
    app.use(morgan('combined'));
}

// --- CRITICAL ORDERING ---
// 1. Serve static files FIRST. This ensures requests for .js, .css, images are handled.
const staticFilesPath = path.join(__dirname, '../frontend/public');
console.log(`[DEBUG] Serving static files from: ${staticFilesPath}`); // Added debug log
app.use(express.static(staticFilesPath));

// 2. Then, define all your API routes.
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'Driver License Renewal API is running',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});
app.use('/api/auth', authRoutes);
app.use('/api/driver', driverRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/sms', smsRoutes);

// 3. Error handling middleware should come after all routes but before the final catch-all.
app.use(errorHandler);

// 4. FINALLY, the catch-all route for serving your single-page application (index.html).
// This ensures that if no static file or API route matches, the frontend's index.html is served.
app.get('*', (req, res) => {
    // This check is a final safeguard, but ideally, express.static and API routes
    // should have handled any valid requests before reaching here.
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }
    
    res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
});


// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
    console.log(`Error: ${err.message}`);
    // Stop scheduler and close server & exit process
    if (reminderScheduler && typeof reminderScheduler.stop === 'function') {
        reminderScheduler.stop();
    }
    if (server) {
        server.close(() => {
            process.exit(1);
        });
    } else {
        process.exit(1);
    }
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
    console.log(`Error: ${err.message}`);
    console.log('Shutting down the server due to Uncaught Exception');
    if (reminderScheduler && typeof reminderScheduler.stop === 'function') {
        reminderScheduler.stop();
    }
    process.exit(1);
});

// Handle SIGTERM and SIGINT for graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received. Shutting down gracefully...');
    if (reminderScheduler && typeof reminderScheduler.stop === 'function') {
        reminderScheduler.stop();
    }
    if (server) {
        server.close(() => {
            console.log('Process terminated');
            process.exit(0);
        });
    } else {
        process.exit(0);
    }
});

process.on('SIGINT', () => {
    console.log('SIGINT received. Shutting down gracefully...');
    if (reminderScheduler && typeof reminderScheduler.stop === 'function') {
        reminderScheduler.stop();
    }
    if (server) {
        server.close(() => {
            console.log('Process terminated');
            process.exit(0);
        });
    } else {
        process.exit(0);
    }
});

// Start server
const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://localhost:${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
    console.log(`📱 Frontend URL: http://localhost:${PORT}`);
    console.log(`🔗 API Base URL: http://localhost:${PORT}/api`);
    console.log(`💚 Health Check: http://localhost:${PORT}/api/health`);
    
    // Start reminder scheduler
    try {
        if (reminderScheduler && typeof reminderScheduler.start === 'function') {
            reminderScheduler.start();
        } else {
            console.warn('⚠️  Reminder scheduler not found or does not have a start method.');
        }
    } catch (error) {
        console.error('❌ Failed to start reminder scheduler:', error);
    }
});

module.exports = app;

