
import mongoose from "mongoose";
import User from "../models/User.js";
import logActivity from "../utils/logActivity.js";
import {
  isPrivileged,
  getRecordScope,
  canAssignRecords,
  validId,
  combineFilters
} from "../utils/recordAccess.js";

const createResourceController = ({
  Model,
  entityType,
  searchableFields,
  populateFields = [],
  allowPermanentDelete = false
}) => {
  const populateQuery = (query) => {
    populateFields.forEach((field) => {
      query.populate(field);
    });

    return query;
  };

  const getSearchFilter = (search) => {
    if (!search || !searchableFields.length) return {};

    const regex = new RegExp(
      search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );

    return {
      $or: searchableFields.map((field) => ({
        [field]: regex
      }))
    };
  };

  const list = async (req, res) => {
    try {
      const {
        search = "",
        status,
        archived = "false",
        page = 1,
        limit = 50
      } = req.query;

      const currentPage = Math.max(1, Number(page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(limit) || 50));

      const filters = [
        getRecordScope(req.user),
        getSearchFilter(search),
        { isArchived: archived === "true" },
        status ? { status } : {}
      ];

      const query = combineFilters(...filters);

      let recordsQuery = Model.find(query)
        .sort({ updatedAt: -1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize);

      recordsQuery = populateQuery(recordsQuery);

      const [records, total] = await Promise.all([
        recordsQuery,
        Model.countDocuments(query)
      ]);

      return res.json({
        records,
        pagination: {
          page: currentPage,
          limit: pageSize,
          total,
          pages: Math.ceil(total / pageSize)
        }
      });
    } catch (error) {
      console.error(`Unable to retrieve ${entityType} records:`, error);
      return res.status(500).json({
        message: `Unable to retrieve ${entityType} records.`
      });
    }
  };

  const create = async (req, res) => {
    try {
      const data = { ...req.body };

      let assignedTo = req.user._id;

      if (canAssignRecords(req.user) && data.assignedTo) {
        if (!validId(data.assignedTo)) {
          return res.status(400).json({ message: "Invalid assignee." });
        }

        const assignee = await User.findOne({
          _id: data.assignedTo,
          accountStatus: "active"
        });

        if (!assignee) {
          return res.status(400).json({
            message: "The selected assignee does not exist or is inactive."
          });
        }

        assignedTo = assignee._id;
      }

      delete data.createdBy;
      data.assignedTo = assignedTo;
      data.createdBy = req.user._id;

      const record = await Model.create(data);

      await logActivity({
        action: "created",
        description: `Created ${entityType.toLowerCase()}: ${record.ownerName || record.firstName || record.address?.street || "New record"}`,
        entityType,
        entityId: record._id,
        performedBy: req.user._id,
        assignedTo: record.assignedTo
      });

      return res.status(201).json({
        message: `${entityType} created successfully.`,
        record
      });
    } catch (error) {
      console.error(`Unable to create ${entityType}:`, error);

      if (error.name === "ValidationError") {
        return res.status(400).json({ message: error.message });
      }

      return res.status(500).json({
        message: `Unable to create ${entityType}.`
      });
    }
  };

  const getById = async (req, res) => {
    try {
      if (!validId(req.params.id)) {
        return res.status(400).json({ message: "Invalid record ID." });
      }

      let query = Model.findOne(
        combineFilters(
          { _id: req.params.id },
          getRecordScope(req.user)
        )
      );

      query = populateQuery(query);

      const record = await query;

      if (!record) {
        return res.status(404).json({ message: `${entityType} not found.` });
      }

      return res.json({ record });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        message: `Unable to retrieve ${entityType}.`
      });
    }
  };

  const update = async (req, res) => {
    try {
      if (!validId(req.params.id)) {
        return res.status(400).json({ message: "Invalid record ID." });
      }

      const data = { ...req.body };

      delete data._id;
      delete data.createdBy;
      delete data.createdAt;
      delete data.updatedAt;

      if (!canAssignRecords(req.user)) {
        delete data.assignedTo;
      } else if (data.assignedTo) {
        if (!validId(data.assignedTo)) {
          return res.status(400).json({ message: "Invalid assignee." });
        }

        const assignee = await User.findOne({
          _id: data.assignedTo,
          accountStatus: "active"
        });

        if (!assignee) {
          return res.status(400).json({
            message: "The selected assignee does not exist or is inactive."
          });
        }
      }

      const record = await Model.findOneAndUpdate(
        combineFilters(
          { _id: req.params.id },
          getRecordScope(req.user)
        ),
        { $set: data },
        { new: true, runValidators: true }
      );

      if (!record) {
        return res.status(404).json({ message: `${entityType} not found.` });
      }

      await logActivity({
        action: "updated",
        description: `Updated ${entityType.toLowerCase()}.`,
        entityType,
        entityId: record._id,
        performedBy: req.user._id,
        assignedTo: record.assignedTo
      });

      return res.json({
        message: `${entityType} updated successfully.`,
        record
      });
    } catch (error) {
      console.error(`Unable to update ${entityType}:`, error);

      if (error.name === "ValidationError") {
        return res.status(400).json({ message: error.message });
      }

      return res.status(500).json({
        message: `Unable to update ${entityType}.`
      });
    }
  };

  const archive = async (req, res) => {
    try {
      if (!validId(req.params.id)) {
        return res.status(400).json({ message: "Invalid record ID." });
      }

      const record = await Model.findOneAndUpdate(
        combineFilters(
          { _id: req.params.id },
          getRecordScope(req.user)
        ),
        {
          $set: {
            isArchived: true,
            archivedAt: new Date()
          }
        },
        { new: true }
      );

      if (!record) {
        return res.status(404).json({ message: `${entityType} not found.` });
      }

      await logActivity({
        action: "archived",
        description: `Archived ${entityType.toLowerCase()}.`,
        entityType,
        entityId: record._id,
        performedBy: req.user._id,
        assignedTo: record.assignedTo
      });

      return res.json({
        message: `${entityType} archived successfully.`,
        record
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        message: `Unable to archive ${entityType}.`
      });
    }
  };

  const restore = async (req, res) => {
    try {
      if (!validId(req.params.id)) {
        return res.status(400).json({ message: "Invalid record ID." });
      }

      const record = await Model.findOneAndUpdate(
        combineFilters(
          { _id: req.params.id },
          getRecordScope(req.user)
        ),
        {
          $set: {
            isArchived: false,
            archivedAt: null
          }
        },
        { new: true }
      );

      if (!record) {
        return res.status(404).json({ message: `${entityType} not found.` });
      }

      await logActivity({
        action: "restored",
        description: `Restored ${entityType.toLowerCase()}.`,
        entityType,
        entityId: record._id,
        performedBy: req.user._id,
        assignedTo: record.assignedTo
      });

      return res.json({
        message: `${entityType} restored successfully.`,
        record
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        message: `Unable to restore ${entityType}.`
      });
    }
  };

  const assign = async (req, res) => {
    try {
      if (!isPrivileged(req.user)) {
        return res.status(403).json({
          message: "Broker or administrator access required."
        });
      }

      const { assignedTo } = req.body;

      if (!validId(req.params.id) || !validId(assignedTo)) {
        return res.status(400).json({ message: "Invalid record or assignee ID." });
      }

      const assignee = await User.findOne({
        _id: assignedTo,
        accountStatus: "active"
      });

      if (!assignee) {
        return res.status(400).json({
          message: "The selected assignee does not exist or is inactive."
        });
      }

      const record = await Model.findByIdAndUpdate(
        req.params.id,
        { assignedTo: assignee._id },
        { new: true, runValidators: true }
      );

      if (!record) {
        return res.status(404).json({ message: `${entityType} not found.` });
      }

      await logActivity({
        action: "assigned",
        description: `Reassigned ${entityType.toLowerCase()}.`,
        entityType,
        entityId: record._id,
        performedBy: req.user._id,
        assignedTo: record.assignedTo
      });

      return res.json({
        message: `${entityType} assigned successfully.`,
        record
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        message: `Unable to assign ${entityType}.`
      });
    }
  };

  const remove = async (req, res) => {
    if (!allowPermanentDelete) {
      return res.status(403).json({
        message: "Permanent deletion is not enabled for this resource."
      });
    }

    try {
      if (!validId(req.params.id)) {
        return res.status(400).json({ message: "Invalid record ID." });
      }

      const record = await Model.findOneAndDelete(
        combineFilters(
          { _id: req.params.id },
          getRecordScope(req.user)
        )
      );

      if (!record) {
        return res.status(404).json({ message: `${entityType} not found.` });
      }

      await logActivity({
        action: "deleted",
        description: `Permanently deleted ${entityType.toLowerCase()}: ${record.address?.street || record._id}`,
        entityType,
        entityId: record._id,
        performedBy: req.user._id,
        assignedTo: record.assignedTo
      });

      return res.json({
        message: `${entityType} permanently deleted successfully.`
      });
    } catch (error) {
      console.error(`Unable to delete ${entityType}:`, error);
      return res.status(500).json({
        message: `Unable to delete ${entityType}.`
      });
    }
  };

  return {
    list,
    create,
    getById,
    update,
    archive,
    restore,
    assign,
    remove: allowPermanentDelete ? remove : undefined
  };
};

export default createResourceController;
