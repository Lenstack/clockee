import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import type { entities } from "@/generated/client";
import { useGetContacts } from "@/hooks/use-contacts";
import { useCreateConversation } from "@/hooks/use-conversations";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Search, User } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

const createConversationFormSchema = z.object({
  contactId: z.string().min(1).max(36),
});

type CreateConversationFormValues = z.infer<
  typeof createConversationFormSchema
>;

export const CreateConversationForm = () => {
  const {
    data: resContacts,
    isLoading: isLoadingContacts,
    error: errorContacts,
  } = useGetContacts({ limit: 20, page: 1 });
  const { mutateAsync, isPending } = useCreateConversation();

  const form = useForm<CreateConversationFormValues>({
    resolver: zodResolver(createConversationFormSchema),
    defaultValues: {
      contactId: "",
    },
    mode: "onChange",
  });

  async function onSubmit(data: CreateConversationFormValues) {
    try {
      await mutateAsync({
        contactId: data.contactId,
      });
      toast.success("Conversation created successfully");
      form.reset();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to create conversation",
      );
    }
  }

  const renderContactItem = (contact: entities.Customer) => (
    <FieldLabel key={contact.Id} htmlFor={contact.Id}>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle>{contact.Name}</FieldTitle>
          <FieldDescription>{contact.Email}</FieldDescription>
        </FieldContent>
        <RadioGroupItem value={contact.Id} id={contact.Id} />
      </Field>
    </FieldLabel>
  );

  const renderSkeleton = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia>
        <Skeleton className="size-8" />
      </ItemMedia>
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
  );

  const renderEmpty = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <User className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>No items</ItemTitle>
        <ItemDescription>You currently have no items.</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderError = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading items</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

  return (
    <form id="form-create-conversation" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldSet>
        <FieldGroup>
          <InputGroup className="w-full">
            <InputGroupInput placeholder="Search..." />
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupAddon align="inline-end">12 results</InputGroupAddon>
          </InputGroup>
        </FieldGroup>
        <FieldGroup>
          <Controller
            name="contactId"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="contactId">Select Contact</FieldLabel>
                <RadioGroup
                  className="w-full"
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  {isLoadingContacts
                    ? renderSkeleton()
                    : errorContacts
                      ? renderError()
                      : resContacts?.customers.length === 0
                        ? renderEmpty()
                        : resContacts?.customers.map((contact) =>
                            renderContactItem(contact),
                          )}
                </RadioGroup>
              </Field>
            )}
          />
        </FieldGroup>
        <FieldGroup>
          <Field>
            <Button
              type="submit"
              disabled={isPending || !form.formState.isValid}
            >
              {isPending ? "Creating..." : "Create Conversation"}
            </Button>
          </Field>
        </FieldGroup>
      </FieldSet>
    </form>
  );
};
