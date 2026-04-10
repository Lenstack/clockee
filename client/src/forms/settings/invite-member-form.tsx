/**
 * Invite Member Form
 * 
 * Phase 4 Task P4-T03: Migrate invite member form
 * Migrated from: /old/src/forms/(settings)/invite-member.tsx
 */

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
// TODO: Implement useSession hook
// import { useSession } from "@/hooks/use-session";
// TODO: Implement useInviteMember hook
// import { useInviteMember } from "@/hooks/use-invitations";
// TODO: Install and use react-hook-form and zod
// import { zodResolver } from "@hookform/resolvers/zod";
// import { Controller, useForm } from "react-hook-form";
// import { toast } from "sonner";
// import * as z from "zod";
import { useState } from "react";

// TODO: Replace with zod schema when available
const validateEmail = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

type Role = "admin" | "member";

interface InviteMemberFormData {
  email: string;
  role: Role;
}

interface FormErrors {
  email?: string;
  role?: string;
}

export const InviteMemberForm = () => {
  // TODO: Replace with real session hook
  const currentOrganizationId = "org-123";
  if (!currentOrganizationId) return null;

  // TODO: Replace with real mutation hook
  const [isPending, setIsPending] = useState(false);

  const [formData, setFormData] = useState<InviteMemberFormData>({
    email: "",
    role: "member",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [isValid, setIsValid] = useState(false);

  const validateForm = () => {
    const newErrors: FormErrors = {};
    
    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (!validateEmail(formData.email)) {
      newErrors.email = "Please enter a valid email address";
    }
    
    if (!formData.role) {
      newErrors.role = "Role is required";
    }
    
    setErrors(newErrors);
    setIsValid(Object.keys(newErrors).length === 0);
    return Object.keys(newErrors).length === 0;
  };

  const handleFieldChange = (field: keyof InviteMemberFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    validateForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsPending(true);
    try {
      // TODO: Replace with real API call
      console.log("TODO: Invite member", {
        organizationId: currentOrganizationId,
        ...formData,
      });
      
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 500));
      
      console.log("Invitation sent successfully");
      setFormData({ email: "", role: "member" });
    } catch (error) {
      console.error("Failed to send invitation", error);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <form id="form-invite-member" onSubmit={handleSubmit}>
      <FieldSet>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email">Email Address</FieldLabel>
            <Input
              id="email"
              type="email"
              placeholder="user@example.com"
              value={formData.email}
              onChange={(e) => handleFieldChange("email", e.target.value)}
            />
            {errors.email && (
              <FieldError>{errors.email}</FieldError>
            )}
          </Field>

          <Field>
            <FieldLabel>Role</FieldLabel>

            <Select 
              value={formData.role} 
              onValueChange={(value) => handleFieldChange("role", value as Role)}
            >
              <SelectTrigger className="w-45">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>

              <SelectContent>
                <SelectGroup>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="member">Member</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            {errors.role && (
              <FieldError>{errors.role}</FieldError>
            )}
          </Field>

          <Field>
            <Button
              type="submit"
              disabled={isPending || !isValid}
            >
              {isPending ? "Sending Invite..." : "Invite Member"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
