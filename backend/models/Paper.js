const mongoose = require('mongoose');

const PaperSchema = new mongoose.Schema({
    author: { type: String, required: true },
    coAuthor: { type: String, required: true },
    registrationNumber: { type: String },
    title: { type: String, required: true },
    publicationType: { type: String, required: true },
    journalType: { type: String },
    patentType: { type: String },
    patentPublisher: { type: String },
    status: { type: String, required: true },
    publishedYear: { type: Number },
    publishedDate: { type: Date },
    paperFile: { type: String, required: true }, // Store the file name
    password: { type: String, required: true }, // Store the password
});

module.exports = mongoose.model('Paper', PaperSchema);