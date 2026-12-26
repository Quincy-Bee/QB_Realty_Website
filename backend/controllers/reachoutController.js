
import ReachoutAgent from "../models/ReachoutAgent.js";
import createResourceController from "./resourceController.js";
import {
  getRecordScope,
  combineFilters
} from "../utils/recordAccess.js";

const resource = createResourceController({
  Model: ReachoutAgent,
  entityType: "ReachoutAgent",
  searchableFields: [
    "firstName",
    "lastName",
    "licenseHolderName",
    "brokerage",
    "email",
    "phone",
    "licenseNumber",
    "borough",
    "city",
    "zip"
  ],
  populateFields: ["assignedTo", "createdBy"]
});

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const list = async (req, res) => {
  try {
    const {
      search = "",
      brokerage = "",
      borough = "",
      licenseType = "",
      status = "",
      archived = "false",
      page = 1,
      limit = 25
    } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 25));

    const filters = [
      getRecordScope(req.user),
      { isArchived: archived === "true" }
    ];

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");

      filters.push({
        $or: [
          { firstName: regex },
          { lastName: regex },
          { licenseHolderName: regex },
          { brokerage: regex },
          { email: regex },
          { phone: regex },
          { licenseNumber: regex },
          { city: regex },
          { zip: regex }
        ]
      });
    }

    if (brokerage.trim()) {
      filters.push({
        brokerage: new RegExp(escapeRegex(brokerage.trim()), "i")
      });
    }

    if (borough.trim()) {
      filters.push({ borough });
    }

    if (licenseType.trim()) {
      filters.push({ licenseType });
    }

    if (status.trim()) {
      filters.push({ status });
    }

    const query = combineFilters(...filters);

    const [records, total] = await Promise.all([
      ReachoutAgent.find(query)
        .sort({ licenseHolderName: 1 })
        .skip((currentPage - 1) * pageSize)
        .limit(pageSize)
        .populate("assignedTo", "name email")
        .populate("createdBy", "name email")
        .lean(),
      ReachoutAgent.countDocuments(query)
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
    console.error("Unable to retrieve Reachout agents:", error);

    return res.status(500).json({
      message: "Unable to retrieve the Reachout directory."
    });
  }
};

export default {
  ...resource,
  list
};
