import mongoose from "mongoose";

export const isPrivileged = (user) =>
  ["admin", "broker"].includes(user?.role);

export const getRecordScope = (user) => {
  if (isPrivileged(user)) return {};

  return {
    $or: [
      { assignedTo: user._id },
      { createdBy: user._id }
    ]
  };
};

export const canAssignRecords = (user) => isPrivileged(user);

export const validId = (id) => mongoose.isValidObjectId(id);

export const combineFilters = (...filters) => {
  const valid = filters.filter(
    (filter) => filter && Object.keys(filter).length
  );

  if (!valid.length) return {};
  if (valid.length === 1) return valid[0];

  return { $and: valid };
};