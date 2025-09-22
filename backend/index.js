const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('./models/User');
const Paper = require('./models/Paper');

const app = express();
const port = 5000;

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/myfaculty', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB Connected'))
.catch((err) => console.log('MongoDB connection error:', err));

// Auth routes
app.post('/signup', async (req, res) => {
  const { email, password, role } = req.body;

  try {
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({ email, password: hashedPassword, role });
    await newUser.save();

    res.status(201).json({ message: 'User registered successfully' });
  } catch (err) {
    console.error('Error while saving user:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({ message: 'User not found' });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);

    if (!isPasswordCorrect) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user._id, role: user.role }, 'your_secret_key', { expiresIn: '1h' });

    res.status(200).json({ token, role: user.role });
  } catch (err) {
    console.error('Error during login:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/dashboard', (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  jwt.verify(token, 'your_secret_key', (err, decoded) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid token' });
    }

    res.status(200).json({ message: 'Welcome to the Dashboard', userId: decoded.userId });
  });
});

// Paper routes
app.get('/api/papers', async (req, res) => {
  try {
    const papers = await Paper.find().sort({ createdAt: -1 });
    res.status(200).json(papers);
  } catch (error) {
    console.error('Error fetching papers:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/papers/year/:year', async (req, res) => {
  try {
    const year = req.params.year;
    const papers = await Paper.find({ publishedYear: year }).sort({ createdAt: -1 });
    res.status(200).json(papers);
  } catch (error) {
    console.error('Error fetching papers by year:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/papers/type/:type', async (req, res) => {
  try {
    const type = req.params.type;
    const papers = await Paper.find({ publicationType: type }).sort({ createdAt: -1 });
    res.status(200).json(papers);
  } catch (error) {
    console.error('Error fetching papers by type:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/papers', upload.single('paperFile'), async (req, res) => {
  try {
    const {
      author,
      coAuthor,
      registrationNumber,
      title,
      publicationType,
      journalType,
      patentType,
      patentPublisher,
      status,
      publishedYear,
      publishedDate,
      password
    } = req.body;

    if (!author || !coAuthor || !title || !publicationType || !status || !password) {
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ 
        message: 'Missing required fields',
        required: ['author', 'coAuthor', 'title', 'publicationType', 'status', 'password']
      });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Paper file is required' });
    }

    const newPaper = new Paper({
      author,
      coAuthor,
      registrationNumber: registrationNumber || null,
      title,
      publicationType,
      journalType: journalType || null,
      patentType: patentType || null,
      patentPublisher: patentPublisher || null,
      status,
      publishedYear: publishedYear || null,
      publishedDate: publishedDate || null,
      password,
      paperFile: req.file.filename
    });

    await newPaper.save();
    res.status(201).json({ 
      message: 'Paper saved successfully',
      paper: newPaper
    });
  } catch (error) {
    console.error('Error saving paper:', error);
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ 
      message: 'Server error',
      error: error.message
    });
  }
});

app.put('/api/papers/:id', upload.single('paperFile'), async (req, res) => {
  try {
    const paperId = req.params.id;
    const {
      author,
      coAuthor,
      registrationNumber,
      title,
      publicationType,
      journalType,
      patentType,
      patentPublisher,
      status,
      publishedYear,
      publishedDate,
      password
    } = req.body;

    if (!author || !coAuthor || !title || !publicationType || !status || !password) {
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ 
        message: 'Missing required fields',
        required: ['author', 'coAuthor', 'title', 'publicationType', 'status', 'password']
      });
    }

    const paper = await Paper.findById(paperId);
    if (!paper) {
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ message: 'Paper not found' });
    }

    paper.author = author;
    paper.coAuthor = coAuthor;
    paper.registrationNumber = registrationNumber || null;
    paper.title = title;
    paper.publicationType = publicationType;
    paper.journalType = journalType || null;
    paper.patentType = patentType || null;
    paper.patentPublisher = patentPublisher || null;
    paper.status = status;
    paper.publishedYear = publishedYear || null;
    paper.publishedDate = publishedDate || null;
    paper.password = password;

    if (req.file) {
      if (paper.paperFile) {
        const oldFilePath = path.join(__dirname, 'uploads', paper.paperFile);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }
      paper.paperFile = req.file.filename;
    }

    await paper.save();
    res.status(200).json({ 
      message: 'Paper updated successfully',
      paper
    });
  } catch (error) {
    console.error('Error updating paper:', error);
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ 
      message: 'Server error',
      error: error.message
    });
  }
});

app.delete('/api/papers/:id', async (req, res) => {
  const { id } = req.params;
  const { password } = req.body;

  try {
    const paper = await Paper.findById(id);
    if (!paper) {
      return res.status(404).json({ message: 'Paper not found' });
    }

    if (paper.password !== password) {
      return res.status(401).json({ message: 'Incorrect password for this paper' });
    }

    if (paper.paperFile) {
      const filePath = path.join(__dirname, 'uploads', paper.paperFile);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await Paper.findByIdAndDelete(id);
    res.status(200).json({ message: 'Paper deleted successfully' });
  } catch (error) {
    console.error('Error deleting paper:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/papers/download/:id', async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper || !paper.paperFile) {
      return res.status(404).json({ message: 'Paper or file not found' });
    }

    const filePath = path.join(__dirname, 'uploads', paper.paperFile);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found on server' });
    }

    res.download(filePath, `${paper.title}${path.extname(paper.paperFile)}`, (err) => {
      if (err) {
        console.error('Error during download:', err);
        res.status(500).json({ message: 'Error downloading file' });
      }
    });
  } catch (error) {
    console.error('Error downloading file:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/papers/verify', async (req, res) => {
  try {
    const { _id, author, coAuthor, title, publicationType, password } = req.body;
    const paper = await Paper.findById(_id);
    
    if (!paper) {
      return res.status(404).json({ verified: false });
    }

    const detailsMatch = (
      paper.author === author &&
      paper.coAuthor === coAuthor &&
      paper.title === title &&
      paper.publicationType === publicationType
    );

    const passwordMatch = (paper.password === password);

    res.json({ 
      verified: detailsMatch && passwordMatch,
      detailsMatch,
      passwordMatch
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// Add this route to your index.js file, preferably with the other paper routes
app.get('/api/papers/author/:authorName', async (req, res) => {
  try {
    const authorName = decodeURIComponent(req.params.authorName);
    
    // Case-insensitive search for author name
    const papers = await Paper.find({ 
      $or: [
        { author: { $regex: new RegExp(authorName, 'i') } },
        { coAuthor: { $regex: new RegExp(authorName, 'i') } }
      ]
    }).sort({ publishedYear: -1, createdAt: -1 });

    if (papers.length === 0) {
      return res.status(404).json({ 
        message: 'No publications found for this author',
        author: authorName
      });
    }

    res.status(200).json(papers);
  } catch (error) {
    console.error('Error fetching author publications:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something broke!', error: err.message });
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});