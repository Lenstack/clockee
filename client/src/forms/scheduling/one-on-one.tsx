//One on One, Group, Round Robin, Collective, One off meeting, Meeting poll.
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

const OneOnOneSchema = z.object({
  appointment_type: z.literal("one_on_one"),
  customer_id: z.string().uuid(),
  service_id: z.string().uuid(),
  staff_id: z.string().uuid(),
  title: z.string(),
  start_time: z.string(),
  timezone: z.string(),
});

export const OneOnOneAppointmentForm = () => {
  const form = useForm<z.infer<typeof OneOnOneSchema>>({
    resolver: zodResolver(OneOnOneSchema),
    defaultValues: {
      appointment_type: "one_on_one",
    },
  });

  async function onSubmit(values: z.infer<typeof OneOnOneSchema>) {
    console.log(values);
    toast.success("One-on-one appointment created");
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

        <Button type="submit" className="w-full">
          Create One-on-One Appointment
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
