import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { insertWebsiteSchema } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export default function SuggestionForm() {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(insertWebsiteSchema),
    defaultValues: {
      url: "",
      viewports: ["mobile", "desktop"],
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/websites", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/websites"] });
      form.reset();
      toast({
        title: "Nice procrastination find! 🎯",
        description: "Your suggestion is being reviewed by our professional time-wasters.",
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
              <FormControl>
                <Input 
                  placeholder="https://totally-not-work-related.com" 
                  {...field}
                  className="border-2 border-black shadow-[2px_2px_0_0_#000] hover:shadow-[3px_3px_0_0_#000] hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all" 
                />
              </FormControl>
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
                <FormLabel className="text-base font-bold">🔍 Best viewed on:</FormLabel>
                <div className="text-sm text-muted-foreground">
                  Where does this website work best? (Both are selected by default)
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

        <Button
          type="submit"
          className="w-full border-4 border-black bg-[#94E8B4] hover:bg-[#7BC496] text-black shadow-[4px_4px_0_0_#000] hover:shadow-[6px_6px_0_0_#000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all duration-200"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Submitting your procrastination tool...
            </>
          ) : (
            "Share this Time-Sink! 🕹️"
          )}
        </Button>
      </form>
    </Form>
  );
}