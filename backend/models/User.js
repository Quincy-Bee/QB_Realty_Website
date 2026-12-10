
import mongoose from "mongoose";
import bcrypt from "bcrypt";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        phone: {
            type: String,
            default: "",
            trim: true
        },

        password: {
            type: String,
            required: true,
            minlength: 8,
            select: false
        },

        brokerage: {
            type: String,
            default: "QB Realty Group",
            trim: true
        },

        headshot: {
            type: String,
            default: ""
        },

        role: {
            type: String,
            enum: ["admin", "broker", "agent", "staff"],
            default: "agent"
        },

        accountStatus: {
            type: String,
            enum: ["active", "inactive", "suspended"],
            default: "active"
        },

        lastLogin: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// =========================================
// HASH PASSWORD BEFORE SAVING
// =========================================

userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;

    this.password = await bcrypt.hash(this.password, 12);
});

// =========================================
// COMPARE PASSWORD
// =========================================

userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;
