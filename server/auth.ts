import bcrypt from "bcryptjs";
import { z } from "zod";
import { generateToken } from "./middleware/auth";
import { IStorage } from "./storage";
import { insertUserSchema } from "@shared/schema";

// Auth schemas
export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signupSchema = insertUserSchema.extend({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export type LoginData = z.infer<typeof loginSchema>;
export type SignupData = z.infer<typeof signupSchema>;

export class AuthService {
  constructor(private storage: IStorage) {}

  async signup(data: SignupData) {
    // Check if user already exists
    const existingUser = await this.storage.getUserByEmail(data.email);
    if (existingUser) {
      throw new Error("User with this email already exists");
    }

    const existingUsername = await this.storage.getUserByUsername(data.username);
    if (existingUsername) {
      throw new Error("Username already taken");
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(data.password, saltRounds);

    // Create user
    const userData = {
      username: data.username,
      email: data.email,
      password: hashedPassword,
      name: data.name,
      major: data.major || null,
    };

    const user = await this.storage.createUser(userData);
    
    // Generate token
    const token = generateToken(user.id);

    // Return user without password
    const { password, ...userWithoutPassword } = user;
    
    return {
      user: userWithoutPassword,
      token,
    };
  }

  async login(data: LoginData) {
    // Find user by email
    const user = await this.storage.getUserByEmail(data.email);
    if (!user) {
      throw new Error("Invalid email or password");
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(data.password, user.password);
    if (!isValidPassword) {
      throw new Error("Invalid email or password");
    }

    // Generate token
    const token = generateToken(user.id);

    // Return user without password
    const { password, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      token,
    };
  }
}