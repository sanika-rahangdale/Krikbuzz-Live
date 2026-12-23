
const express = require("express");
const router = express.Router();

const {
    getMatches,
    getMatchById
} = require("../controllers/matchController");

// Get all matches
router.get("/", getMatches);

// Get one match by ID
router.get("/:id", getMatchById);

module.exports = router;
