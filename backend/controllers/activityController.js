import Activity from "../models/Activity.js";
import { getRecordScope } from "../utils/recordAccess.js";

export const getActivities = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));

    const filters = [
  ["admin", "broker"].includes(req.user?.role)
    ? {}
    : {
        $or: [
          { assignedTo: req.user._id },
          { performedBy: req.user._id }
        ]
      }
];

    if (req.query.entityType) {
      filters.push({ entityType: req.query.entityType });
    }

    if (req.query.action) {
      filters.push({ action: req.query.action });
    }

    const query = filters.filter((item) => Object.keys(item).length);

    const filter = query.length > 1 ? { $and: query } : query[0] || {};

    const [activities, total] = await Promise.all([
      Activity.find(filter)
        .populate("performedBy", "name email role")
        .populate("assignedTo", "name email role")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Activity.countDocuments(filter)
    ]);

    return res.json({
      activities,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error("Unable to retrieve activities:", error);
    return res.status(500).json({
      message: "Unable to retrieve activities."
    });
  }
};