import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { updateWebsiteSchema, Website, Category, timeEstimateEnum } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

interface AdminWebsiteFormProps {
  initialData?: Website;
  categories: Category[];
  onSubmitSuccess?: () => void;
}

export default function AdminWebsiteForm({ initialData, categories, onSubmitSuccess }: AdminWebsiteFormProps) {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(updateWebsiteSchema),
    defaultValues: {
      url: initialData?.url || "",
      title: initialData?.title || "",
      description: initialData?.description || "",
      categoryId: initialData?.categoryId || categories[0]?.id,
      timeEstimate: initialData?.timeEstimate || 15,
      approved: initialData?.approved || false,
      viewports: initialData?.viewports || ["mobile", "desktop"],
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      if (initialData) {
        await apiRequest("PATCH", `/api/websites/${initialData.id}`, data);
      } else {
        await apiRequest("POST", "/api/websites", data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/websites"] });
      form.reset();
      onSubmitSuccess?.();
      toast({
        title: `Website ${initialData ? "updated" : "created"} successfully! 🎉`,
        description: initialData
          ? "The website has been updated in the directory."
          : "The website has been added to the directory.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Oops! Error happened",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => mutation.mutate(data))}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel>URL</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="categoryId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select
                value={field.value?.toString()}
                onValueChange={(value) => field.onChange(parseInt(value))}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id.toString()}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="timeEstimate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Time Estimate</FormLabel>
              <Select
                value={field.value?.toString()}
                onValueChange={(value) => field.onChange(parseInt(value))}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select time estimate" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {timeEstimateEnum.map((time) => (
                    <SelectItem key={time.value} value={time.value.toString()}>
                      {time.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="viewports"
          render={({ field }) => (
            <FormItem>
              <div className="mb-4">
                <FormLabel className="text-base">Best Viewports</FormLabel>
                <div className="text-sm text-muted-foreground">
                  Select which devices this website works best on
                </div>
              </div>
              <div className="flex items-center space-x-6">
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value?.includes("mobile")}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          field.onChange([...field.value, "mobile"]);
                        } else {
                          field.onChange(field.value?.filter((v: string) => v !== "mobile"));
                        }
                      }}
                    />
                  </FormControl>
                  <div className="grid gap-1.5 leading-none">
                    <FormLabel className="text-sm font-normal">
                      📱 Mobile
                    </FormLabel>
                  </div>
                </FormItem>
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value?.includes("desktop")}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          field.onChange([...field.value, "desktop"]);
                        } else {
                          field.onChange(field.value?.filter((v: string) => v !== "desktop"));
                        }
                      }}
                    />
                  </FormControl>
                  <div className="grid gap-1.5 leading-none">
                    <FormLabel className="text-sm font-normal">
                      🖥️ Desktop
                    </FormLabel>
                  </div>
                </FormItem>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="approved"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">Approved</FormLabel>
                <div className="text-sm text-muted-foreground">
                  This website will be visible to all users if approved
                </div>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <div className="flex gap-2">
          <Button
            type="submit"
            className="flex-1"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {initialData ? "Updating..." : "Creating..."}
              </>
            ) : (
              initialData ? "Update Website" : "Create Website"
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}