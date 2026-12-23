
const express = require("express");
const router = express.Router();

const {
    getMatchBalls
} = require("../controllers/ballController");

// Get ball history for a match
router.get("/:id/balls", getMatchBalls);

module.exports = router;
