const express = require("express");
const { body, validationResult } = require("express-validator");
const Task = require("../models/Task");
const Volunteer = require("../models/Volunteer");

const router = express.Router();

const taskValidation = [
  body("title").trim().isLength({ min: 5 }).withMessage("Title must be at least 5 characters"),
  body("description").trim().isLength({ min: 1, max: 200 }).withMessage("Description is required and must be under 200 characters"),
  body("priority").isIn(["critical", "high", "medium"]).withMessage("Invalid priority"),
  body("minVolunteers").optional().isInt({ min: 1 }).withMessage("Minimum volunteers must be at least 1"),
  body("requiredSkills").optional().isArray().withMessage("Required skills must be an array")
];

router.get("/", async (req, res) => {
  try {
    const filter = req.query.priority ? { priority: req.query.priority } : {};
    const tasks = await Task.find(filter).populate("assignedVolunteers", "name skills availability");
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

router.post("/", taskValidation, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const task = await Task.create({
      title: req.body.title,
      description: req.body.description,
      priority: req.body.priority,
      status: "pending",
      minVolunteers: req.body.minVolunteers || 1,
      requiredSkills: req.body.requiredSkills || [],
      assignedVolunteers: []
    });
    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ error: "Failed to create task" });
  }
});

router.patch("/:id/status", async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    if (task.status === "pending") {
      task.status = "active";
    } else if (task.status === "active") {
      task.status = "completed";
    } else if (task.status === "completed") {
      task.status = "pending";
    } else {
      return res.status(400).json({ error: "Illegal status transition" });
    }

    await task.save();
    res.json(task);
  } catch (error) {
    res.status(500).json({ error: "Failed to update status" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Task.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Task not found" });
    }

    const affectedVolunteers = await Volunteer.find({ assignedTasks: deleted._id });

    for (const volunteer of affectedVolunteers) {
      volunteer.assignedTasks = volunteer.assignedTasks.filter(
        (taskId) => taskId.toString() !== deleted._id.toString()
      );
      volunteer.availability = volunteer.assignedTasks.length ? "on_task" : "available";
      await volunteer.save();
    }

    res.json({ message: "Task deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete task" });
  }
});

router.post(
  "/:id/assign",
  [body("volunteerId").notEmpty().withMessage("volunteerId is required")],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { volunteerId } = req.body;

    try {
      const task = await Task.findById(req.params.id);
      const volunteer = await Volunteer.findById(volunteerId);

      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }

      if (!volunteer) {
        return res.status(404).json({ error: "Volunteer not found" });
      }

      if (task.status === "completed") {
        return res.status(400).json({ error: "Cannot assign volunteers to a completed task" });
      }

      if (volunteer.availability !== "available") {
        return res.status(400).json({ error: "Volunteer is not available" });
      }

      const alreadyAssigned = task.assignedVolunteers.some(
        (assignedId) => assignedId.toString() === volunteer._id.toString()
      );
      if (alreadyAssigned) {
        return res.status(400).json({ error: "Volunteer already assigned" });
      }

      task.assignedVolunteers.push(volunteer._id);
      volunteer.assignedTasks.push(task._id);
      volunteer.availability = "on_task";

      await task.save();
      await volunteer.save();

      const populatedTask = await Task.findById(task._id).populate("assignedVolunteers", "name skills availability");
      res.json({ message: "Volunteer assigned successfully", task: populatedTask, volunteer });
    } catch (error) {
      res.status(500).json({ error: "Failed to assign volunteer" });
    }
  }
);

module.exports = router;
