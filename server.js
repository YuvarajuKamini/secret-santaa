// Load environment variables
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

// Configuration from environment variables
const config = {
    port: process.env.PORT || 3001,
    mongoUri: process.env.MONGODB_URI,
    adminPassword: process.env.ADMIN_PASSWORD || 'santa2024',
    appName: process.env.APP_NAME || 'Secret Santa',
    nodeEnv: process.env.NODE_ENV || 'development'
};

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// MongoDB Connection
mongoose.connect(config.mongoUri)
    .then(() => console.log(`[${config.appName}] Connected to MongoDB Atlas`))
    .catch(err => {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    });

// Schemas
const participantSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, default: null }, // null until participant sets it
    assignedTo: { type: String, default: null },
    createdAt: { type: Date, default: Date.now }
});

const gameSchema = new mongoose.Schema({
    isShuffled: { type: Boolean, default: false },
    shuffledAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now }
});

const Participant = mongoose.model('Participant', participantSchema);
const Game = mongoose.model('Game', gameSchema);

// Helper function: Shuffle array (Fisher-Yates algorithm)
function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// Generate valid Secret Santa assignments
// Rules:
// 1. No one gets themselves
// 2. Each person is assigned to exactly ONE other person (no duplicates)
function generateAssignments(participants) {
    let attempts = 0;
    const maxAttempts = 100;

    while (attempts < maxAttempts) {
        const givers = [...participants];
        const receivers = shuffleArray([...participants]);

        // Check if anyone is assigned to themselves
        let valid = true;
        for (let i = 0; i < givers.length; i++) {
            if (givers[i].toLowerCase() === receivers[i].toLowerCase()) {
                valid = false;
                break;
            }
        }

        if (valid) {
            const assignments = {};
            for (let i = 0; i < givers.length; i++) {
                assignments[givers[i]] = receivers[i];
            }

            // Verify: each receiver appears exactly once
            const receiverSet = new Set(Object.values(assignments));
            if (receiverSet.size === participants.length) {
                return assignments;
            }
        }

        attempts++;
    }

    // Fallback: Simple rotation (always works, guarantees unique assignments)
    const shuffled = shuffleArray([...participants]);
    const assignments = {};
    for (let i = 0; i < shuffled.length; i++) {
        assignments[shuffled[i]] = shuffled[(i + 1) % shuffled.length];
    }
    return assignments;
}

// API Routes

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        app: config.appName,
        environment: config.nodeEnv
    });
});

// Admin: Verify password (login to admin panel)
app.post('/api/admin/verify', (req, res) => {
    const { adminPassword } = req.body;

    if (adminPassword !== config.adminPassword) {
        return res.status(401).json({ error: 'Invalid admin password' });
    }

    res.json({ success: true, message: 'Admin access granted' });
});

// Admin: Add a participant (name + email)
app.post('/api/admin/add-participant', async (req, res) => {
    try {
        const { adminPassword, name, email } = req.body;

        if (adminPassword !== config.adminPassword) {
            return res.status(401).json({ error: 'Invalid admin password' });
        }

        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Name is required' });
        }

        if (!email || !email.trim()) {
            return res.status(400).json({ error: 'Email is required' });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        // Check if email already exists
        const existing = await Participant.findOne({ email: cleanEmail });
        if (existing) {
            return res.status(400).json({ error: 'This email is already registered' });
        }

        // Check if game already shuffled
        const game = await Game.findOne();
        if (game && game.isShuffled) {
            return res.status(400).json({ error: 'Cannot add participants. The game has already started!' });
        }

        // Create new participant (password will be set by the participant later)
        const participant = new Participant({
            name: cleanName,
            email: cleanEmail,
            password: null
        });
        await participant.save();

        res.json({
            success: true,
            message: `Participant "${cleanName}" added successfully!`
        });

    } catch (error) {
        console.error('Add participant error:', error);
        res.status(500).json({ error: 'Failed to add participant. Please try again.' });
    }
});

// Participant: Set password (first time setup)
app.post('/api/set-password', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !email.trim()) {
            return res.status(400).json({ error: 'Email is required' });
        }

        if (!password || password.length < 4) {
            return res.status(400).json({ error: 'Password must be at least 4 characters' });
        }

        const cleanEmail = email.trim().toLowerCase();

        // Find participant by email
        const participant = await Participant.findOne({ email: cleanEmail });

        if (!participant) {
            return res.status(404).json({ error: 'Email not found. Please contact the admin.' });
        }

        if (participant.password) {
            return res.status(400).json({ error: 'Password already set. Please use login instead.' });
        }

        // Set the password
        participant.password = password;
        await participant.save();

        res.json({
            success: true,
            message: 'Password set successfully! You can now login to see your Secret Santa assignment once the game starts.'
        });

    } catch (error) {
        console.error('Set password error:', error);
        res.status(500).json({ error: 'Failed to set password. Please try again.' });
    }
});

// Login and reveal assignment
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !email.trim()) {
            return res.status(400).json({ error: 'Please enter your email' });
        }

        if (!password) {
            return res.status(400).json({ error: 'Please enter your password' });
        }

        const cleanEmail = email.trim().toLowerCase();

        // Find participant by email
        const participant = await Participant.findOne({ email: cleanEmail });

        if (!participant) {
            return res.status(404).json({ error: 'Email not found. Please contact the admin.' });
        }

        if (!participant.password) {
            return res.status(400).json({
                error: 'Password not set yet. Please set your password first.',
                needsPasswordSetup: true
            });
        }

        if (participant.password !== password) {
            return res.status(401).json({ error: 'Incorrect password' });
        }

        // Check if game has been shuffled
        const game = await Game.findOne();
        if (!game || !game.isShuffled) {
            return res.status(400).json({
                error: 'The game has not started yet. Please wait for the admin to shuffle assignments.',
                notStarted: true
            });
        }

        if (!participant.assignedTo) {
            return res.status(400).json({ error: 'Assignment not found. Please contact admin.' });
        }

        res.json({
            success: true,
            giver: participant.name,
            receiver: participant.assignedTo
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed. Please try again.' });
    }
});

// Admin: Shuffle and generate assignments
app.post('/api/shuffle', async (req, res) => {
    try {
        const { adminPassword } = req.body;

        if (adminPassword !== config.adminPassword) {
            return res.status(401).json({ error: 'Invalid admin password' });
        }

        const participants = await Participant.find();

        if (participants.length < 2) {
            return res.status(400).json({
                error: `Need at least 2 participants. Currently registered: ${participants.length}`
            });
        }

        // Generate assignments
        const names = participants.map(p => p.name);
        const assignments = generateAssignments(names);

        // Update each participant with their assignment
        for (const participant of participants) {
            participant.assignedTo = assignments[participant.name];
            await participant.save();
        }

        // Mark game as shuffled
        await Game.deleteMany({});
        const game = new Game({
            isShuffled: true,
            shuffledAt: new Date()
        });
        await game.save();

        res.json({
            success: true,
            message: `Assignments generated for ${participants.length} participants!`,
            participantCount: participants.length
        });

    } catch (error) {
        console.error('Shuffle error:', error);
        res.status(500).json({ error: 'Failed to generate assignments' });
    }
});

// Get game status
app.get('/api/status', async (req, res) => {
    try {
        const participantCount = await Participant.countDocuments();
        const game = await Game.findOne();

        res.json({
            participantCount,
            isShuffled: game ? game.isShuffled : false,
            shuffledAt: game ? game.shuffledAt : null
        });

    } catch (error) {
        console.error('Status error:', error);
        res.status(500).json({ error: 'Failed to get status' });
    }
});

// Get list of registered participants (for admin view)
app.get('/api/participants', async (req, res) => {
    try {
        const participants = await Participant.find().select('name email password -_id');
        res.json({
            participants: participants.map(p => ({
                name: p.name,
                email: p.email,
                hasPassword: !!p.password
            }))
        });
    } catch (error) {
        console.error('Participants error:', error);
        res.status(500).json({ error: 'Failed to get participants' });
    }
});

// Admin: Reset game
app.post('/api/reset', async (req, res) => {
    try {
        const { adminPassword } = req.body;

        if (adminPassword !== config.adminPassword) {
            return res.status(401).json({ error: 'Invalid admin password' });
        }

        await Participant.deleteMany({});
        await Game.deleteMany({});

        res.json({ success: true, message: 'Game reset successfully' });

    } catch (error) {
        console.error('Reset error:', error);
        res.status(500).json({ error: 'Failed to reset game' });
    }
});

// Serve index.html for all other routes
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server with automatic port finding
function startServer(port) {
    const portNum = parseInt(port, 10);
    const server = app.listen(portNum, '0.0.0.0', () => {
        console.log('========================================');
        console.log(`  ${config.appName}`);
        console.log('========================================');
        console.log(`  Environment: ${config.nodeEnv}`);
        console.log(`  Port: ${portNum}`);
        console.log(`  URL: http://localhost:${portNum}`);
        console.log('========================================');
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.log(`Port ${portNum} is busy, trying port ${portNum + 1}...`);
            startServer(portNum + 1);
        } else {
            console.error('Server error:', err);
            process.exit(1);
        }
    });
}

startServer(config.port);
