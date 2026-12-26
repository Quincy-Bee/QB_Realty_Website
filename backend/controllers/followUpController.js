import mongoose from "mongoose";
import FollowUp from "../models/FollowUp.js";
import Contact from "../models/Contact.js";
import Prospect from "../models/Prospect.js";
import Listing from "../models/Listing.js";
import ReachoutAgent from "../models/ReachoutAgent.js";
import User from "../models/User.js";
import logActivity from "../utils/logActivity.js";
import {
  isPrivileged,
  getRecordScope,
  combineFilters,
  validId
} from "../utils/recordAccess.js";

const entityModels = {
  Contact,
  Prospect,
  Listing,
  ReachoutAgent
};

const verifyEntityAccess = async (entityType, entityId, user) => {
  const Model = entityModels[entityType];

  if (!Model || !validId(entityId)) return null;

  return Model.findOne(
    combineFilters(
      { _id: entityId },
      getRecordScope(user),
      Model.schema.path("isArchived") ? { isArchived: false } : {}
    )
  );
};

export const getFollowUps = async (req, res) => {
  try {
    const {
      status = "Pending",
      entityType,
      due = "",
      page = 1,
      limit = 50
    } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 50));

    const filters = [
      getRecordScope(req.user),
      status ? { status } : {},
      entityType ? { entityType } : {}
    ];

    if (due === "overdue") {
      filters.push({ dueAt: { $lt: new Date() }, status: "Pending" });
    } else if (due === "upcoming") {
      filters.push({ dueAt: { $gte: new Date() }, status: "Pending" });
    } else if (due === "today") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);

      filters.push({ dueAt: { $gte: start, $lt: end } });
    }

    const query = combineFilters(...filters);

    const [followUps, total] = await Promise.all([
      FollowUp.find(query)
        .populate("assignedTo", "name email role")
        .populate("createdBy", "name email role")
        .populate("completedBy", "name email role")
        .populate("entityId")
        .sort({ dueAt: 1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize),
      FollowUp.countDocuments(query)
    ]);

    return res.json({
      followUps,
      pagination: {
        page: currentPage,
        limit: pageSize,
        total,
        pages: Math.ceil(total / pageSize)
      }
    });
  } catch (error) {
    console.error("Unable to retrieve follow-ups:", error);
    return res.status(500).json({
      message: "Unable to retrieve follow-ups."
    });
  }
};

export const createFollowUp = async (req, res) => {
  try {
    const {
      title,
      type,
      entityType,
      entityId,
      dueAt,
      notes,
      assignedTo
    } = req.body;

    if (!title?.trim() || !entityType || !entityId || !dueAt) {
      return res.status(400).json({
        message: "Title, related record, and due date are required."
      });
    }

    if (!entityModels[entityType] || !validId(entityId)) {
      return res.status(400).json({
        message: "Invalid related record."
      });
    }

    if (Number.isNaN(new Date(dueAt).getTime())) {
      return res.status(400).json({ message: "Invalid due date." });
    }

    const entity = await verifyEntityAccess(entityType, entityId, req.user);

    if (!entity) {
      return res.status(404).json({
        message: "Related record not found or access denied."
      });
    }

    let finalAssignee = req.user._id;

    if (isPrivileged(req.user) && assignedTo) {
      if (!validId(assignedTo)) {
        return res.status(400).json({ message: "Invalid assignee." });
      }

      const user = await User.findOne({
        _id: assignedTo,
        accountStatus: "active"
      });

      if (!user) {
        return res.status(400).json({
          message: "Selected assignee does not exist or is inactive."
        });
      }

      finalAssignee = user._id;
    }

    const followUp = await FollowUp.create({
      title: title.trim(),
      type,
      entityType,
      entityId,
      dueAt: new Date(dueAt),
      notes,
      assignedTo: finalAssignee,
      createdBy: req.user._id
    });

    await logActivity({
      action: "follow_up_created",
      description: `Scheduled follow-up: ${followUp.title}`,
      entityType: "FollowUp",
      entityId: followUp._id,
      performedBy: req.user._id,
      assignedTo: followUp.assignedTo,
      metadata: { relatedEntityType: entityType, relatedEntityId: entityId }
    });

    return res.status(201).json({
      message: "Follow-up created successfully.",
      followUp
    });
  } catch (error) {
    console.error("Unable to create follow-up:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }

    return res.status(500).json({
      message: "Unable to create follow-up."
    });
  }
};

export const updateFollowUp = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: "Invalid follow-up ID." });
    }

    const followUp = await FollowUp.findOne(
      combineFilters(
        { _id: req.params.id },
        getRecordScope(req.user)
      )
    );

    if (!followUp) {
      return res.status(404).json({ message: "Follow-up not found." });
    }

    const { title, type, dueAt, notes, status, assignedTo } = req.body;

    if (title !== undefined) followUp.title = title;
    if (type !== undefined) followUp.type = type;
    if (notes !== undefined) followUp.notes = notes;

    if (dueAt !== undefined) {
      if (Number.isNaN(new Date(dueAt).getTime())) {
        return res.status(400).json({ message: "Invalid due date." });
      }
      followUp.dueAt = new Date(dueAt);
    }

    if (status !== undefined) {
      if (!["Pending", "Completed", "Cancelled"].includes(status)) {
        return res.status(400).json({ message: "Invalid follow-up status." });
      }

      followUp.status = status;

      if (status === "Completed") {
        followUp.completedAt = new Date();
        followUp.completedBy = req.user._id;
      } else {
        followUp.completedAt = null;
        followUp.completedBy = null;
      }
    }

    if (assignedTo !== undefined && isPrivileged(req.user)) {
      if (!validId(assignedTo)) {
        return res.status(400).json({ message: "Invalid assignee." });
      }

      const user = await User.findOne({
        _id: assignedTo,
        accountStatus: "active"
      });

      if (!user) {
        return res.status(400).json({
          message: "Selected assignee does not exist or is inactive."
        });
      }

      followUp.assignedTo = user._id;
    }

    await followUp.save();

    await logActivity({
      action: status === "Completed" ? "follow_up_completed" : "follow_up_updated",
      description: status === "Completed"
        ? `Completed follow-up: ${followUp.title}`
        : `Updated follow-up: ${followUp.title}`,
      entityType: "FollowUp",
      entityId: followUp._id,
      performedBy: req.user._id,
      assignedTo: followUp.assignedTo
    });

    return res.json({
      message: "Follow-up updated successfully.",
      followUp
    });
  } catch (error) {
    console.error("Unable to update follow-up:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }

    return res.status(500).json({
      message: "Unable to update follow-up."
    });
  }
};

export const deleteFollowUp = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: "Invalid follow-up ID." });
    }

    const followUp = await FollowUp.findOne(
      combineFilters(
        { _id: req.params.id },
        getRecordScope(req.user)
      )
    );

    if (!followUp) {
      return res.status(404).json({ message: "Follow-up not found." });
    }

    if (!isPrivileged(req.user) &&
        String(followUp.createdBy) !== String(req.user._id)) {
      return res.status(403).json({
        message: "Only the creator or a broker can delete this follow-up."
      });
    }

    await followUp.deleteOne();

    await logActivity({
      action: "follow_up_deleted",
      description: `Deleted follow-up: ${followUp.title}`,
      entityType: "FollowUp",
      entityId: followUp._id,
      performedBy: req.user._id,
      assignedTo: followUp.assignedTo
    });

    return res.json({ message: "Follow-up deleted successfully." });
  } catch (error) {
    console.error("Unable to delete follow-up:", error);
    return res.status(500).json({
      message: "Unable to delete follow-up."
    });
  }
};