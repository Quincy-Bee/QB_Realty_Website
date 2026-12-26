import ReachoutAgent from "../models/ReachoutAgent.js";
import createResourceController from "./resourceController.js";

export default createResourceController({
  Model: ReachoutAgent,
  entityType: "ReachoutAgent",
  searchableFields: [
    "firstName",
    "lastName",
    "brokerage",
    "email",
    "phone",
    "licenseNumber",
    "borough"
  ],
  populateFields: ["assignedTo", "createdBy"]
});