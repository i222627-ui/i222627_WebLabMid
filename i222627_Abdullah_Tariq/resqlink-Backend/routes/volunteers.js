const express = require("express");
const { body, validationResult } = require("express-validator");
const Volunteer = require("../models/Volunteer");

const router = express.Router();

const volunteerValidation = [
  body("name").trim().notEmpty().withMessage("Name is required"),
  body("email").trim().isEmail().withMessage("Valid email is required"),
  body("skills").optional().isArray().withMessage("Skills must be an array")
];

router.get("/", async (req, res) => {
  try {
    const volunteers = await Volunteer.find();
    res.json(volunteers);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch volunteers" });
  }
});

router.post("/", volunteerValidation, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const existingVolunteer = await Volunteer.findOne({ email: req.body.email.toLowerCase().trim() });
    if (existingVolunteer) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const volunteer = await Volunteer.create({
      name: req.body.name,
      email: req.body.email,
      skills: req.body.skills || [],
      availability: "available",
      assignedTasks: []
    });
    res.status(201).json(volunteer);
  } catch (error) {
    res.status(500).json({ error: "Failed to create volunteer" });
  }
});

module.exports = router;
