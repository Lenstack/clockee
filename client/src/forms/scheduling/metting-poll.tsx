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

const MeetingPollSchema = z.object({
  appointment_type: z.literal("meeting_poll"),
  customer_id: z.string().uuid(),
  service_id: z.string().uuid(),
  title: z.string(),
  timezone: z.string(),
  poll_config: z.object({
    duration: z.number(),
    deadline: z.string(),
  }),
});

export const MeetingPollForm = () => {
  const form = useForm<z.infer<typeof MeetingPollSchema>>({
    resolver: zodResolver(MeetingPollSchema),
    defaultValues: {
      appointment_type: "meeting_poll",
      poll_config: {
        duration: 60,
      },
    },
  });

  async function onSubmit(values: z.infer<typeof MeetingPollSchema>) {
    console.log(values);
    toast.success("Meeting poll created");
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <InputField form={form} name="title" label="Title" />
        <InputField form={form} name="customer_id" label="Customer ID" />
        <InputField form={form} name="service_id" label="Service ID" />
        <InputField form={form} name="timezone" label="Timezone" />
        <InputField
          form={form}
          name="poll_config.duration"
          label="Duration (minutes)"
          type="number"
        />
        <InputField
          form={form}
          name="poll_config.deadline"
          label="Poll Deadline"
          type="datetime-local"
        />

        <Button type="submit" className="w-full">
          Create Meeting Poll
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
