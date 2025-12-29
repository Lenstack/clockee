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

const CollectiveSchema = z.object({
  appointment_type: z.literal("collective"),
  customer_id: z.string().uuid(),
  service_id: z.string().uuid(),
  title: z.string(),
  start_time: z.string(),
  timezone: z.string(),
  collective_config: z.object({
    staff_ids: z.array(z.string()),
    require_all_staff: z.boolean(),
  }),
});

export const CollectiveAppointmentForm = () => {
  const form = useForm<z.infer<typeof CollectiveSchema>>({
    resolver: zodResolver(CollectiveSchema),
    defaultValues: {
      appointment_type: "collective",
      collective_config: {
        staff_ids: [],
        require_all_staff: true,
      },
    },
  });

  async function onSubmit(values: z.infer<typeof CollectiveSchema>) {
    console.log(values);
    toast.success("Collective appointment created");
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
          Create Collective Appointment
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
