import Prospect from "../models/Prospect.js";
import createResourceController from "./resourceController.js";

export default createResourceController({
  Model: Prospect,
  entityType: "Prospect",
  searchableFields: [
    "ownerName",
    "email",
    "phone",
    "property.street",
    "property.apartment",
    "property.zipCode"
  ],
  populateFields: ["assignedTo", "createdBy"]
});