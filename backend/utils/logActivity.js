import Activity from "../models/Activity.js";

const logActivity = async ({
  action,
  description,
  entityType,
  entityId,
  performedBy,
  assignedTo = null,
  metadata = {}
}) => {
  try {
    return await Activity.create({
      action,
      description,
      entityType,
      entityId,
      performedBy,
      assignedTo,
      metadata
    });
  } catch (error) {
    // Activity logging should not break the primary operation.
    console.error("Activity logging failed:", error.message);
    return null;
  }
};

export default logActivity;