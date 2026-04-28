const Task = require("./models/Task");
const Volunteer = require("./models/Volunteer");

async function getStats() {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [taskStats] = await Task.aggregate([
    {
      $group: {
        _id: null,
        totalActive: {
          $sum: {
            $cond: [{ $eq: ["$status", "active"] }, 1, 0]
          }
        },
        totalCritical: {
          $sum: {
            $cond: [{ $eq: ["$priority", "critical"] }, 1, 0]
          }
        },
        completedToday: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "completed"] },
                  { $gte: ["$createdAt", startOfToday] }
                ]
              },
              1,
              0
            ]
          }
        }
      }
    }
  ]);

  const totalVolunteers = await Volunteer.countDocuments();

  return {
    totalActive: taskStats?.totalActive || 0,
    totalCritical: taskStats?.totalCritical || 0,
    totalVolunteers,
    completedToday: taskStats?.completedToday || 0
  };
}

module.exports = getStats;
