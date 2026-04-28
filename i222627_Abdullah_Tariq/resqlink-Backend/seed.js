require("dotenv").config();
const mongoose = require("mongoose");
const Task = require("./models/Task");
const Volunteer = require("./models/Volunteer");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/resqlink";

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);

    await Task.deleteMany({});
    await Volunteer.deleteMany({});

    const ahmad = await Volunteer.create({
      name: "Ahmad K.",
      email: "ahmad@example.com",
      skills: ["Medical", "Logistics"],
      availability: "on_task"
    });

    const sara = await Volunteer.create({
      name: "Sara M.",
      email: "sara@example.com",
      skills: ["Engineering", "Logistics"],
      availability: "on_task"
    });

    const bilal = await Volunteer.create({
      name: "Bilal R.",
      email: "bilal@example.com",
      skills: ["Water Sanitation", "First Aid"],
      availability: "on_task"
    });

    await Task.create({
      title: "Medical Supply Distribution",
      description: "Deliver medicines and emergency kits to flood-affected families.",
      priority: "critical",
      status: "active",
      minVolunteers: 2,
      requiredSkills: ["Medical", "Logistics"],
      assignedVolunteers: []
    });

    const shelterTask = await Task.create({
      title: "Shelter Infrastructure Zone B",
      description: "Repair damaged shelter units and reinforce temporary housing.",
      priority: "high",
      status: "pending",
      minVolunteers: 3,
      requiredSkills: ["Engineering", "Logistics"],
      assignedVolunteers: [ahmad._id, sara._id, bilal._id]
    });

    await Task.create({
      title: "Water Purification",
      description: "Install and monitor mobile purification units for clean water access.",
      priority: "medium",
      status: "completed",
      minVolunteers: 2,
      requiredSkills: ["Water Sanitation", "Engineering"],
      assignedVolunteers: []
    });

    ahmad.assignedTasks = [shelterTask._id];
    sara.assignedTasks = [shelterTask._id];
    bilal.assignedTasks = [shelterTask._id];

    await ahmad.save();
    await sara.save();
    await bilal.save();

    console.log("Seeded successfully");
    await mongoose.disconnect();
  } catch (error) {
    console.error(error);
    await mongoose.disconnect();
  }
}

seed();
