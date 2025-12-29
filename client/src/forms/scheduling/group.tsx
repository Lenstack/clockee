"use client";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";

const GroupAppointmentSchema = z.object({
  appointment_type: z.literal("group"),
  customer_id: z.string().uuid(),
  service_id: z.string().uuid(),
  staff_id: z.string().uuid(),
  title: z.string().min(2),
  start_time: z.string(),
  timezone: z.string(),
  location: z.string(),
  location_type: z.literal("physical"),
  group_config: z.object({
    max_attendees: z.number().min(2),
    allow_waitlist: z.boolean(),
  }),
  send_notification: z.boolean(),
});

export const GroupAppointmentForm = () => {
  const form = useForm<z.infer<typeof GroupAppointmentSchema>>({
    resolver: zodResolver(GroupAppointmentSchema),
    defaultValues: {
      appointment_type: "group",
      group_config: {
        max_attendees: 25,
        allow_waitlist: true,
      },
      send_notification: true,
    },
  });

  async function onSubmit(values: z.infer<typeof GroupAppointmentSchema>) {
    console.log(values);
    toast.success("Group appointment created");
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <InputField form={form} name="title" label="Title" />
        <InputField form={form} name="customer_id" label="Customer ID" />
        <InputField form={form} name="service_id" label="Service ID" />
        <InputField form={form} name="staff_id" label="Staff ID" />
        <InputField
          form={form}
          name="start_time"
          label="Start Time"
          type="datetime-local"
        />
        <InputField form={form} name="timezone" label="Timezone" />
        <InputField form={form} name="location" label="Location" />

        <InputField
          form={form}
          name="group_config.max_attendees"
          label="Max Attendees"
          type="number"
        />

        <Button type="submit" className="w-full">
          Create Group Appointment
        </Button>
      </form>
    </Form>
  );
};

const InputField = ({ form, name, label, type = "text" }: any) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <Input type={type} {...field} />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);
