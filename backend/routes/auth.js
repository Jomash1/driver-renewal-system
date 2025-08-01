const express = require('express');
const { body, validationResult } = require('express-validator');
const { getFirestore, COLLECTIONS } = require('../config/firebase');
const {
    hashPassword,
    comparePasswords, // Corrected from comparePassword to comparePasswords
    generateToken,
    isValidEmail,
    isValidKenyanPhone,
    isValidKenyanId,
    sanitizeInput
} = require('../utils/auth');
const notificationService = require('../services/notificationService');

const router = express.Router();

// Register new user
router.post('/register', [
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
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(['driver', 'admin']).withMessage('Role must be either driver or admin')
], async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const { name, email, phone, idNumber, password, role } = req.body;

        // Sanitize inputs
        const sanitizedData = {
            name: sanitizeInput(name),
            email: email.toLowerCase().trim(),
            phone: sanitizeInput(phone),
            idNumber: sanitizeInput(idNumber),
            role: role
        };

        const db = getFirestore();
        
        if (!db) {
            // Mock registration for development
            const mockUser = {
                id: Date.now().toString(),
                ...sanitizedData,
                createdAt: new Date().toISOString()
            };

            const token = generateToken({
                id: mockUser.id,
                email: mockUser.email,
                role: mockUser.role
            });

            return res.status(201).json({
                success: true,
                message: 'User registered successfully (mock mode)',
                token,
                user: {
                    id: mockUser.id,
                    name: mockUser.name,
                    email: mockUser.email,
                    phone: mockUser.phone,
                    idNumber: mockUser.idNumber,
                    role: mockUser.role
                }
            });
        }

        // Check if user already exists
        const usersRef = db.collection(COLLECTIONS.USERS);
        const existingUserByEmail = await usersRef.where('email', '==', sanitizedData.email).get();
        const existingUserByPhone = await usersRef.where('phone', '==', sanitizedData.phone).get();
        const existingUserById = await usersRef.where('idNumber', '==', sanitizedData.idNumber).get();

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

        // Hash password
        const hashedPassword = await hashPassword(password);

        // Create user document
        const userData = {
            ...sanitizedData,
            password: hashedPassword,
            createdAt: new Date(),
            updatedAt: new Date(),
            isActive: true,
            emailVerified: false
        };

        const userRef = await usersRef.add(userData);
        const userId = userRef.id;

        // Generate JWT token
        const token = generateToken({
            id: userId,
            email: sanitizedData.email,
            role: sanitizedData.role
        });

        // Return success response (without password)
        const { password: _, ...userResponse } = userData;
        
        // Send welcome notification
        try {
            await notificationService.sendWelcomeNotification({
                id: userId,
                ...userResponse
            });
        } catch (notificationError) {
            console.error('Welcome notification error:', notificationError);
            // Don't fail registration if notification fails
        }
        
        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            token,
            user: {
                id: userId,
                ...userResponse
            }
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during registration'
        });
    }
});

// Login user
router.post('/login', [
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                errors: errors.array()
            });
        }

        const { email, password } = req.body;
        const sanitizedEmail = email.toLowerCase().trim();

        const db = getFirestore();
        
        if (!db) {
            // Mock login for development
            const mockUsers = [
                {
                    id: '1',
                    name: 'John Kamau',
                    email: 'john@example.com',
                    phone: '+254712345678',
                    idNumber: '12345678',
                    role: 'driver',
                    password: '$2a$12$mockhashedpassword' // This would be 'password123'
                },
                {
                    id: '2',
                    name: 'Admin User',
                    email: 'admin@example.com',
                    phone: '+254787654321',
                    idNumber: '87654321',
                    role: 'admin',
                    password: '$2a$12$mockhashedpassword' // This would be 'admin123'
                }
            ];

            const mockUser = mockUsers.find(user => user.email === sanitizedEmail);
            
            if (!mockUser) {
                return res.status(401).json({
                    success: false,
                    message: 'Invalid credentials'
                });
            }

            // In mock mode, accept any password for demo purposes
            const token = generateToken({
                id: mockUser.id,
                email: mockUser.email,
                role: mockUser.role
            });

            return res.status(200).json({
                success: true,
                message: 'Login successful (mock mode)',
                token,
                user: {
                    id: mockUser.id,
                    name: mockUser.name,
                    email: mockUser.email,
                    phone: mockUser.phone,
                    idNumber: mockUser.idNumber,
                    role: mockUser.role
                }
            });
        }

        // Find user by email
        const usersRef = db.collection(COLLECTIONS.USERS);
        const userQuery = await usersRef.where('email', '==', sanitizedEmail).get();

        if (userQuery.empty) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        const userDoc = userQuery.docs[0];
        const userData = userDoc.data();
        const userId = userDoc.id;

        // Check if user is active
        if (!userData.isActive) {
            return res.status(401).json({
                success: false,
                message: 'Account has been deactivated'
            });
        }

        // Verify password
        const isPasswordValid = await comparePasswords(password, userData.password); // Corrected function name
        
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Update last login
        await userDoc.ref.update({
            lastLogin: new Date(),
            updatedAt: new Date()
        });

        // Generate JWT token
        const token = generateToken({
            id: userId,
            email: userData.email,
            role: userData.role
        });

        // Return success response (without password)
        const { password: _, ...userResponse } = userData;

        res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: userId,
                ...userResponse
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during login'
        });
    }
});

// Forgot password
router.post('/forgot-password', [
    body('email').isEmail().withMessage('Please provide a valid email')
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

        const { email } = req.body;
        const sanitizedEmail = email.toLowerCase().trim();

        // For now, just return success message
        // In production, you would send a password reset email
        res.status(200).json({
            success: true,
            message: 'Password reset instructions sent to your email'
        });

    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Verify token (for frontend to check if user is still authenticated)
router.get('/verify', async (req, res) => {
    try {
        let token;

        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'No token provided'
            });
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            res.status(200).json({
                success: true,
                message: 'Token is valid',
                user: {
                    id: decoded.id,
                    email: decoded.email,
                    role: decoded.role
                }
            });
        } catch (error) {
            return res.status(401).json({
                success: false,
                message: 'Invalid token'
            });
        }

    } catch (error) {
        console.error('Token verification error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;
