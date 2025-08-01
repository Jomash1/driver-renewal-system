// Global variables
let currentUser = null;

// DOM Content Loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

// Initialize Application
function initializeApp() {
    // Check if user is already logged in
    checkAuthState();
    
    // Initialize event listeners
    initializeEventListeners();
    
    // Initialize smooth scrolling
    initializeSmoothScrolling();
    
    // Initialize mobile menu
    initializeMobileMenu();

    // Add CSS for notifications and loading (moved here for better organization)
    addDynamicStyles();
}

// Check Authentication State
function checkAuthState() {
    const token = localStorage.getItem('authToken');
    const user = localStorage.getItem('userData');
    
    if (token && user) {
        currentUser = JSON.parse(user);
        updateNavigation(true);
    }
}

// Initialize Event Listeners
function initializeEventListeners() {
    // Login form submission
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Register form submission
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
    
    // Navbar Login/Register buttons
    const navLoginBtn = document.getElementById('navLoginBtn');
    if (navLoginBtn) {
        navLoginBtn.addEventListener('click', openLoginModal);
    }

    const navRegisterBtn = document.getElementById('navRegisterBtn');
    if (navRegisterBtn) {
        navRegisterBtn.addEventListener('click', openRegisterModal);
    }

    // Hero section "Get Started" buttons
    const heroGetStartedBtn = document.getElementById('heroGetStartedBtn');
    if (heroGetStartedBtn) {
        heroGetStartedBtn.addEventListener('click', openRegisterModal);
    }

    const heroHowItWorksBtn = document.getElementById('heroHowItWorksBtn');
    if (heroHowItWorksBtn) {
        heroHowItWorksBtn.addEventListener('click', () => scrollToSection('how-it-works'));
    }

    // CTA section "Start Your Free Account" button
    const ctaRegisterBtn = document.getElementById('ctaRegisterBtn');
    if (ctaRegisterBtn) {
        ctaRegisterBtn.addEventListener('click', openRegisterModal);
    }

    // Modal close buttons (X icon)
    const loginModalCloseBtn = document.getElementById('loginModalCloseBtn');
    if (loginModalCloseBtn) {
        loginModalCloseBtn.addEventListener('click', () => closeModal('loginModal'));
    }

    const registerModalCloseBtn = document.getElementById('registerModalCloseBtn');
    if (registerModalCloseBtn) {
        registerModalCloseBtn.addEventListener('click', () => closeModal('registerModal'));
    }

    // Switch between login/register modals
    const switchToRegisterLink = document.getElementById('switchToRegisterLink');
    if (switchToRegisterLink) {
        switchToRegisterLink.addEventListener('click', (e) => {
            e.preventDefault(); // Prevent default link behavior
            switchToRegister();
        });
    }

    const switchToLoginLink = document.getElementById('switchToLoginLink');
    if (switchToLoginLink) {
        switchToLoginLink.addEventListener('click', (e) => {
            e.preventDefault(); // Prevent default link behavior
            switchToLogin();
        });
    }

    // Modal close events (clicking outside modal)
    window.addEventListener('click', function(event) {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            if (event.target === modal) {
                modal.style.display = 'none';
                document.body.style.overflow = 'auto'; // Restore scroll
            }
        });
    });
    
    // Escape key to close modals
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            closeAllModals();
        }
    });
}

// Initialize Smooth Scrolling
function initializeSmoothScrolling() {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href.startsWith('#')) {
                e.preventDefault();
                const targetId = href.substring(1);
                scrollToSection(targetId);
            }
        });
    });
}

// Initialize Mobile Menu
function initializeMobileMenu() {
    const hamburger = document.querySelector('.hamburger');
    const navMenu = document.querySelector('.nav-menu');
    
    if (hamburger && navMenu) {
        hamburger.addEventListener('click', function() {
            navMenu.classList.toggle('active');
            hamburger.classList.toggle('active');
        });
    }
}

// Scroll to Section
function scrollToSection(sectionId) {
    const element = document.getElementById(sectionId);
    if (element) {
        const offsetTop = element.offsetTop - 80; // Account for fixed navbar
        window.scrollTo({
            top: offsetTop,
            behavior: 'smooth'
        });
    }
}

// Modal Functions
function openLoginModal() {
    closeAllModals(); // Close any other open modals
    document.getElementById('loginModal').style.display = 'block';
    document.body.style.overflow = 'hidden'; // Prevent background scroll
}

function openRegisterModal() {
    closeAllModals(); // Close any other open modals
    document.getElementById('registerModal').style.display = 'block';
    document.body.style.overflow = 'hidden'; // Prevent background scroll
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto'; // Restore scroll
    }
}

function closeAllModals() {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.style.display = 'none';
    });
    document.body.style.overflow = 'auto'; // Restore scroll
}

function switchToRegister() {
    closeModal('loginModal');
    openRegisterModal();
}

function switchToLogin() {
    closeModal('registerModal');
    openLoginModal();
}

// Authentication Functions
async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const loginData = {
        email: formData.get('email'),
        password: formData.get('password')
    };
    
    try {
        showLoading('Signing in...');
        
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(loginData)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            // Store authentication data
            localStorage.setItem('authToken', result.token);
            localStorage.setItem('userData', JSON.stringify(result.user));
            
            currentUser = result.user;
            
            showSuccess('Login successful! Redirecting...');
            
            // Redirect based on user role
            setTimeout(() => {
                if (result.user.role === 'admin') {
                    window.location.href = '/admin-dashboard.html';
                } else {
                    window.location.href = '/driver-dashboard.html';
                }
            }, 1500);
            
        } else {
            showError(result.message || 'Login failed. Please try again.');
        }
        
    } catch (error) {
        console.error('Login error:', error);
        showError('Network error. Please check your connection and try again.');
    } finally {
        hideLoading();
    }
}

async function handleRegister(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    
    // Validate passwords match
    const password = formData.get('password');
    const confirmPassword = formData.get('confirmPassword');
    
    if (password !== confirmPassword) {
        showError('Passwords do not match.');
        return;
    }
    
    const registerData = {
        name: formData.get('name'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        idNumber: formData.get('idNumber'),
        password: password,
        role: formData.get('role')
    };
    
    // Basic validation for role selection
    if (!registerData.role || registerData.role === "") {
        showError('Please select an account type (Driver or Administrator).');
        return;
    }
    
    // Basic validation for terms agreement
    const termsAgreed = document.getElementById('registerTerms').checked; // Get checkbox by ID
    if (!termsAgreed) {
        showError('You must agree to the Terms of Service and Privacy Policy.');
        return;
    }
    
    try {
        showLoading('Creating account...');
        
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(registerData)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showSuccess('Account created successfully! Please check your email for verification.');
            
            // Close modal and switch to login
            setTimeout(() => {
                closeModal('registerModal');
                openLoginModal();
            }, 2000);
            
        } else {
            showError(result.message || 'Registration failed. Please try again.');
        }
        
    } catch (error) {
        console.error('Registration error:', error);
        showError('Network error. Please check your connection and try again.');
    } finally {
        hideLoading();
    }
}

// Update Navigation based on auth state
function updateNavigation(isLoggedIn) {
    const navMenu = document.querySelector('.nav-menu');
    const loginBtn = document.getElementById('navLoginBtn'); // Use ID for direct selection
    const registerBtn = document.getElementById('navRegisterBtn'); // Use ID for direct selection

    if (isLoggedIn && currentUser) {
        // Hide login/register buttons
        if (loginBtn) loginBtn.style.display = 'none';
        if (registerBtn) registerBtn.style.display = 'none';

        // Remove any existing user menu to prevent duplicates
        const existingUserMenu = document.querySelector('.user-menu');
        if (existingUserMenu) {
            existingUserMenu.remove();
        }

        // Create new user menu
        const userMenu = document.createElement('div');
        userMenu.className = 'user-menu';
        userMenu.innerHTML = `
            <span>Welcome, ${currentUser.name || currentUser.email}</span>
            <button class="btn-logout">Logout</button>
        `;
        
        // Append user menu to navMenu
        if (navMenu) {
            navMenu.appendChild(userMenu);
        }

        // Add event listener to the newly created logout button
        const logoutBtn = userMenu.querySelector('.btn-logout');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', logout);
        }

    } else {
        // Ensure login/register buttons are visible if logged out
        if (loginBtn) loginBtn.style.display = 'inline-block';
        if (registerBtn) registerBtn.style.display = 'inline-block';
        
        // Remove any existing user menu
        const existingUserMenu = document.querySelector('.user-menu');
        if (existingUserMenu) {
            existingUserMenu.remove();
        }
    }
}


// Logout Function
function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userData');
    currentUser = null;
    
    showSuccess('Logged out successfully!');
    
    setTimeout(() => {
        window.location.href = '/'; // Redirect to home page
    }, 1000);
}

// Utility Functions for Notifications and Loading
function showLoading(message = 'Loading...') {
    let loadingOverlay = document.getElementById('loadingOverlay');
    
    if (!loadingOverlay) {
        loadingOverlay = document.createElement('div');
        loadingOverlay.id = 'loadingOverlay';
        document.body.appendChild(loadingOverlay); // Append to body first
    }
    
    loadingOverlay.innerHTML = `
        <div class="loading-content">
            <div class="spinner"></div>
            <p>${message}</p>
        </div>
    `;
    loadingOverlay.style.display = 'flex';
}

function hideLoading() {
    const loadingOverlay = document.getElementById('loadingOverlay');
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
}

function showSuccess(message) {
    showNotification(message, 'success');
}

function showError(message) {
    showNotification(message, 'error');
}

function showInfo(message) {
    showNotification(message, 'info');
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas ${getNotificationIcon(type)}"></i>
            <span>${message}</span>
            <button class="notification-close">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Add event listener for the close button within the notification
    const closeButton = notification.querySelector('.notification-close');
    if (closeButton) {
        closeButton.addEventListener('click', () => notification.remove());
    }

    setTimeout(() => {
        if (notification.parentNode) {
            notification.classList.add('show');
        }
    }, 50); // Small delay to allow CSS transition

    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.classList.remove('show'); // Animate out
            setTimeout(() => notification.remove(), 300); // Remove after animation
        }
    }, 5000);
}

function getNotificationIcon(type) {
    switch (type) {
        case 'success': return 'fa-check-circle';
        case 'error': return 'fa-exclamation-circle';
        case 'warning': return 'fa-exclamation-triangle';
        default: return 'fa-info-circle';
    }
}

// Form Validation Helpers (These are present but not explicitly called within handleRegister/handleLogin yet)
// Backend validation is more robust, but frontend can provide immediate feedback.
// Consider integrating these into handleRegister/handleLogin for better UX.
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function validatePhone(phone) {
    // Basic regex for +254XXXXXXXXX
    const re = /^\+254\d{9}$/;
    return re.test(phone);
}

function validateIdNumber(idNumber) {
    // Basic regex for 7 or 8 digits
    const re = /^\d{7,8}$/;
    return re.test(idNumber);
}

// Function to add dynamic styles
function addDynamicStyles() {
    const additionalStyles = `
        /* General Modal Styling */
        .modal {
            display: none; /* Hidden by default */
            position: fixed; /* Stay in place */
            z-index: 1000; /* Sit on top */
            left: 0;
            top: 0;
            width: 100%; /* Full width */
            height: 100%; /* Full height */
            background-color: rgba(0,0,0,0.6); /* Black w/ opacity */
            display: flex; /* Use flexbox for centering */
            align-items: center; /* Center vertically */
            justify-content: center; /* Center horizontally */
        }

        .modal-content {
            background-color: #fefefe;
            padding: 30px;
            border-radius: 15px;
            box-shadow: 0 15px 40px rgba(0, 0, 0, 0.2);
            width: 90%; /* Adjust as needed */
            max-width: 500px; /* Max width for larger screens */
            position: relative;
            animation-name: animatetop;
            animation-duration: 0.4s;
            /* --- MODAL SCROLL FIX START --- */
            max-height: 90vh; /* Limit height to 90% of viewport height */
            overflow-y: auto; /* Enable vertical scrolling if content overflows */
            /* --- MODAL SCROLL FIX END --- */
        }

        .modal-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
            padding-bottom: 10px;
            border-bottom: 1px solid #eee;
        }

        .modal-header h2 {
            margin: 0;
            color: var(--primary-color);
        }

        .modal-content .close {
            color: #aaa;
            font-size: 28px;
            font-weight: bold;
            cursor: pointer;
            padding: 5px;
            transition: color 0.3s ease;
        }

        .modal-content .close:hover,
        .modal-content .close:focus {
            color: #333;
            text-decoration: none;
        }

        .auth-form .form-group {
            margin-bottom: 15px;
        }

        .auth-form label {
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
            color: #555;
        }

        .auth-form input[type="text"],
        .auth-form input[type="email"],
        .auth-form input[type="password"],
        .auth-form input[type="tel"],
        .auth-form select {
            width: calc(100% - 20px); /* Account for padding */
            padding: 12px 10px;
            border: 1px solid #ddd;
            border-radius: 8px;
            font-size: 1rem;
            box-sizing: border-box; /* Include padding in width */
            transition: border-color 0.3s ease;
        }

        .auth-form input[type="text"]:focus,
        .auth-form input[type="email"]:focus,
        .auth-form input[type="password"]:focus,
        .auth-form input[type="tel"]:focus,
        .auth-form select:focus {
            border-color: var(--primary-color);
            outline: none;
        }

        .auth-form .form-options {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
            flex-wrap: wrap; /* Allow wrapping on small screens */
        }

        .auth-form .checkbox-container {
            display: block;
            position: relative;
            padding-left: 28px;
            cursor: pointer;
            font-size: 0.9rem;
            user-select: none;
            color: #666;
        }

        .auth-form .checkbox-container input {
            position: absolute;
            opacity: 0;
            cursor: pointer;
            height: 0;
            width: 0;
        }

        .auth-form .checkmark {
            position: absolute;
            top: 0;
            left: 0;
            height: 20px;
            width: 20px;
            background-color: #eee;
            border-radius: 5px;
        }

        .auth-form .checkbox-container:hover input ~ .checkmark {
            background-color: #ccc;
        }

        .auth-form .checkbox-container input:checked ~ .checkmark {
            background-color: var(--primary-color);
        }

        .auth-form .checkmark:after {
            content: "";
            position: absolute;
            display: none;
        }

        .auth-form .checkbox-container input:checked ~ .checkmark:after {
            display: block;
        }

        .auth-form .checkbox-container .checkmark:after {
            left: 7px;
            top: 3px;
            width: 5px;
            height: 10px;
            border: solid white;
            border-width: 0 3px 3px 0;
            transform: rotate(45deg);
        }

        .auth-form .forgot-password {
            color: var(--primary-color);
            text-decoration: none;
            font-size: 0.9rem;
            transition: color 0.3s ease;
        }

        .auth-form .forgot-password:hover {
            text-decoration: underline;
        }

        .auth-switch {
            text-align: center;
            margin-top: 20px;
            padding-top: 15px;
            border-top: 1px solid #eee;
        }

        .auth-switch p {
            margin: 0;
            color: #666;
        }

        .auth-switch a {
            color: var(--primary-color);
            text-decoration: none;
            font-weight: 600;
            transition: color 0.3s ease;
        }

        .auth-switch a:hover {
            text-decoration: underline;
        }

        /* Animations */
        @keyframes animatetop {
            from { top: -300px; opacity: 0 }
            to { top: 0; opacity: 1 }
        }

        /* Loading Overlay */
        #loadingOverlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.7);
            display: none;
            justify-content: center;
            align-items: center;
            z-index: 3000;
            opacity: 0;
            transition: opacity 0.3s ease-in-out;
        }
        #loadingOverlay.show {
            opacity: 1;
        }
        
        .loading-content {
            background: white;
            padding: 2rem;
            border-radius: 15px;
            text-align: center;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        }
        
        .spinner {
            width: 40px;
            height: 40px;
            border: 4px solid #f3f3f3;
            border-top: 4px solid var(--primary-color);
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin: 0 auto 1rem;
        }
        
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
        
        /* Notifications */
        .notification {
            position: fixed;
            top: 100px;
            right: 20px;
            background: white;
            border-radius: 10px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
            z-index: 2500;
            transform: translateX(calc(100% + 20px)); /* Start off-screen */
            opacity: 0;
            transition: transform 0.3s ease-out, opacity 0.3s ease-out;
            min-width: 300px;
            max-width: 400px;
        }
        
        .notification.show {
            transform: translateX(0);
            opacity: 1;
        }
        
        .notification-content {
            padding: 1rem 1.5rem;
            display: flex;
            align-items: center;
            gap: 1rem;
        }
        
        .notification-success {
            border-left: 4px solid #28a745;
        }
        
        .notification-error {
            border-left: 4px solid #dc3545;
        }
        
        .notification-info {
            border-left: 4px solid #17a2b8;
        }
        
        .notification-success .fas {
            color: #28a745;
        }
        
        .notification-error .fas {
            color: #dc3545;
        }
        
        .notification-info .fas {
            color: #17a2b8;
        }
        
        .notification-close {
            background: none;
            border: none;
            cursor: pointer;
            color: #999;
            margin-left: auto;
            font-size: 1.2rem;
            padding: 0.5rem;
        }
        
        .notification-close:hover {
            color: #333;
        }
        
        /* User Menu */
        .user-menu {
            display: flex;
            align-items: center;
            gap: 1rem;
        }
        
        .btn-logout {
            padding: 0.5rem 1rem;
            background: var(--secondary-color);
            color: white;
            border: none;
            border-radius: 20px;
            cursor: pointer;
            font-weight: 500;
            transition: all 0.3s ease;
        }
        
        .btn-logout:hover {
            background: #a00e20;
            transform: translateY(-2px);
        }
        
        /* Mobile Menu Styles */
        @media (max-width: 768px) {
            .nav-menu {
                display: none; /* Hidden by default on mobile */
                flex-direction: column;
                position: absolute;
                top: 100%;
                left: 0;
                width: 100%;
                background: white;
                padding: 2rem;
                box-shadow: 0 5px 25px rgba(0, 0, 0, 0.1);
                transition: all 0.3s ease-in-out;
            }
            .nav-menu.active {
                display: flex; /* Show when active */
            }
            .nav-menu a, .nav-menu button {
                width: 100%;
                text-align: center;
                margin-bottom: 1rem;
            }
            .hamburger {
                display: flex; /* Show hamburger on mobile */
                flex-direction: column;
                justify-content: space-around;
                width: 30px;
                height: 25px;
                cursor: pointer;
                z-index: 1001; /* Ensure it's above other elements */
            }
            .hamburger span {
                display: block;
                width: 100%;
                height: 3px;
                background: var(--primary-color);
                border-radius: 3px;
                transition: all 0.3s ease-in-out;
            }
            .hamburger.active span:nth-child(1) {
                transform: rotate(-45deg) translate(-5px, 6px);
            }
            .hamburger.active span:nth-child(2) {
                opacity: 0;
            }
            .hamburger.active span:nth-child(3) {
                transform: rotate(45deg) translate(-5px, -6px);
            }
        }
    `;
    
    const styleSheet = document.createElement('style');
    styleSheet.textContent = additionalStyles;
    document.head.appendChild(styleSheet);
}

