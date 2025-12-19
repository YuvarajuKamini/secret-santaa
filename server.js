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
    name: { type: String, required: true, unique: true },
    password: { type: String, required: true },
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

// Register new participant
app.post('/api/register', async (req, res) => {
    try {
        const { name, password } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Name is required' });
        }

        if (!password || password.length < 4) {
            return res.status(400).json({ error: 'Password must be at least 4 characters' });
        }

        const cleanName = name.trim();

        // Check if name already exists
        const existing = await Participant.findOne({
            name: { $regex: new RegExp(`^${cleanName}$`, 'i') }
        });

        if (existing) {
            return res.status(400).json({ error: 'This name is already registered' });
        }

        // Check if game already shuffled
        const game = await Game.findOne();
        if (game && game.isShuffled) {
            return res.status(400).json({ error: 'Registration is closed. The game has already started!' });
        }

        // Create new participant
        const participant = new Participant({
            name: cleanName,
            password: password
        });
        await participant.save();

        res.json({
            success: true,
            message: 'Registration successful! You can now login to see your Secret Santa assignment once the game starts.'
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
});

// Login and reveal assignment
app.post('/api/login', async (req, res) => {
    try {
        const { name, password } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Please enter your name' });
        }

        if (!password) {
            return res.status(400).json({ error: 'Please enter your password' });
        }

        const cleanName = name.trim();

        // Find participant
        const participant = await Participant.findOne({
            name: { $regex: new RegExp(`^${cleanName}$`, 'i') }
        });

        if (!participant) {
            return res.status(404).json({ error: 'Name not found. Please register first.' });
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

// Get list of registered participants (names only)
app.get('/api/participants', async (req, res) => {
    try {
        const participants = await Participant.find().select('name -_id');
        res.json({
            participants: participants.map(p => p.name)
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

// Start server
app.listen(config.port, '0.0.0.0', () => {
    console.log('========================================');
    console.log(`  ${config.appName}`);
    console.log('========================================');
    console.log(`  Environment: ${config.nodeEnv}`);
    console.log(`  Port: ${config.port}`);
    console.log(`  URL: http://localhost:${config.port}`);
    console.log('========================================');
});
