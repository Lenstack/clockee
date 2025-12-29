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

const RoundRobinSchema = z.object({
  appointment_type: z.literal("round_robin"),
  customer_id: z.string().uuid(),
  service_id: z.string().uuid(),
  title: z.string().min(2),
  start_time: z.string(),
  timezone: z.string(),
  location_type: z.literal("phone"),
});

export const RoundRobinAppointmentForm = () => {
  const form = useForm<z.infer<typeof RoundRobinSchema>>({
    resolver: zodResolver(RoundRobinSchema),
    defaultValues: {
      appointment_type: "round_robin",
      location_type: "phone",
    },
  });

  async function onSubmit(values: z.infer<typeof RoundRobinSchema>) {
    console.log(values);
    toast.success("Round robin appointment created");
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <InputField form={form} name="title" label="Title" />
        <InputField form={form} name="customer_id" label="Customer ID" />
        <InputField form={form} name="service_id" label="Service ID" />
        <InputField
          form={form}
          name="start_time"
          label="Start Time"
          type="datetime-local"
        />
        <InputField form={form} name="timezone" label="Timezone" />

        <Button type="submit" className="w-full">
          Create Round Robin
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
