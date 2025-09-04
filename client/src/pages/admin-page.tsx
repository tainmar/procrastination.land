import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Website,
  Category,
  Contact,
  insertCategorySchema,
  insertContactSchema,
  PaginatedResponse,
} from "@shared/schema";
import { useState, useEffect } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { useLocation, useRoute } from "wouter";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistance } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { EmojiLoader } from "@/components/ui/emoji-loader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import AdminWebsiteForm from "@/components/admin-website-form";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export default function AdminPage() {
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  const [, params] = useRoute("/admin/:tab?/:page?");

  // Extract tab and page from URL
  const currentTab = params?.tab || "websites";
  const urlPage = parseInt(params?.page || "1");

  const [websitesPage, setWebsitesPage] = useState(urlPage);
  const [contactsPage, setContactsPage] = useState(urlPage);
  const [open, setOpen] = useState(false);
  const [openCategory, setOpenCategory] = useState(false);
  const [openContact, setOpenContact] = useState(false);
  const [showPublished, setShowPublished] = useState(true);
  const [showSubscribed, setShowSubscribed] = useState(true);
  const [websiteSearch, setWebsiteSearch] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [categoriesPage, setCategoriesPage] = useState(1);

  // Debounced search values
  const debouncedWebsiteSearch = useDebounce(websiteSearch, 500);
  const debouncedContactSearch = useDebounce(contactSearch, 500);
  const debouncedCategorySearch = useDebounce(categorySearch, 500);

  // Update page states when URL changes
  useEffect(() => {
    if (currentTab === "websites") {
      setWebsitesPage(urlPage);
    } else if (currentTab === "contacts") {
      setContactsPage(urlPage);
    }
  }, [currentTab, urlPage]);

  // Helper function to update URL
  const updateUrl = (tab: string, page: number = 1) => {
    setLocation(`/admin/${tab}${page > 1 ? `/${page}` : ""}`);
  };

  const { data: websitesData, isLoading } = useQuery({
    queryKey: [
      "/api/admin/websites",
      websitesPage,
      showPublished,
      debouncedWebsiteSearch,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: websitesPage.toString(),
        per_page: "20",
        show_published: showPublished.toString(),
      });
      if (debouncedWebsiteSearch) params.set("search", debouncedWebsiteSearch);

      const response = await apiRequest("GET", `/api/admin/websites?${params}`);
      return response.json();
    },
  });

  const { data: categoriesData, isLoading: isCategoriesLoading } = useQuery({
    queryKey: ["/api/categories", categoriesPage, debouncedCategorySearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: categoriesPage.toString(),
        per_page: "20",
      });
      if (debouncedCategorySearch)
        params.set("search", debouncedCategorySearch);

      const response = await apiRequest("GET", `/api/categories?${params}`);
      return response.json();
    },
  });

  const categories = categoriesData?.items || [];

  const form = useForm({
    resolver: zodResolver(insertCategorySchema),
    defaultValues: {
      name: "",
      color: "#000000",
    },
  });

  const categoryMutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/categories", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      form.reset();
      toast({
        title: "Success",
        description: "Category created successfully",
      });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      toast({
        title: "Success",
        description: "Category deleted successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, color }: { id: number; color: string }) => {
      await apiRequest("PATCH", `/api/categories/${id}`, { color });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      toast({
        title: "Success",
        description: "Category color updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Contacts queries and mutations
  const [contactsPerPage] = useState(10);

  const { data: contactsData, isLoading: isContactsLoading } = useQuery<
    PaginatedResponse<Contact>
  >({
    queryKey: [
      "/api/contacts",
      contactsPage,
      contactsPerPage,
      showSubscribed ? "subscribed" : "unsubscribed",
      debouncedContactSearch,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: contactsPage.toString(),
        per_page: contactsPerPage.toString(),
      });
      params.set("subscribed", showSubscribed ? "subscribed" : "unsubscribed");
      if (debouncedContactSearch) params.set("search", debouncedContactSearch);

      const response = await fetch(`/api/contacts?${params}`);
      if (!response.ok) throw new Error("Failed to fetch contacts");
      return response.json();
    },
  });

  const contacts = contactsData?.items || [];

  const contactForm = useForm({
    resolver: zodResolver(insertContactSchema),
    defaultValues: {
      email: "",
    },
  });

  const addContactMutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/contacts", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      contactForm.reset();
      toast({
        title: "Success",
        description: "Contact added successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteContactMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/contacts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      toast({
        title: "Success",
        description: "Contact deleted successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/websites/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/websites"] });
      toast({
        title: "Success",
        description: "Website deleted successfully",
      });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async ({ id, publish }: { id: number; publish: boolean }) => {
      await apiRequest("PATCH", `/api/admin/websites/${id}/publish`, {
        publish,
      });
    },
    onSuccess: (_, { publish }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/websites"] });
      toast({
        title: "Success",
        description: `Website ${publish ? "published" : "unpublished"} successfully`,
      });
    },
  });

  const websites = websitesData?.items || [];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-primary">Admin Dashboard</h1>
          <div className="flex gap-4">
            <Button variant="outline" asChild>
              <Link href="/">Back to Home</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs
          value={currentTab}
          onValueChange={(value) => updateUrl(value)}
          className="space-y-6"
        >
          <TabsList>
            <TabsTrigger value="websites">Websites</TabsTrigger>
            <TabsTrigger value="categories">Categories</TabsTrigger>
            <TabsTrigger value="contacts">Contacts</TabsTrigger>
          </TabsList>

          <TabsContent value="categories" className="space-y-6">
            {/* Desktop layout */}
            <div className="hidden md:flex justify-between items-center">
              <Dialog open={openCategory} onOpenChange={setOpenCategory}>
                <DialogTrigger asChild>
                  <Button>New Category</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Category</DialogTitle>
                  </DialogHeader>
                  <Form {...form}>
                    <form
                      onSubmit={form.handleSubmit((data) => {
                        categoryMutation.mutate(data);
                        setOpenCategory(false);
                      })}
                      className="space-y-4"
                    >
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="color"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Color</FormLabel>
                            <FormControl>
                              <div className="flex gap-2">
                                <Input
                                  type="color"
                                  {...field}
                                  className="w-24"
                                />
                                <Input {...field} placeholder="#000000" />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className="w-full"
                        disabled={categoryMutation.isPending}
                      >
                        {categoryMutation.isPending ? (
                          <>
                            <EmojiLoader size="sm" className="mr-2" />
                            Creating...
                          </>
                        ) : (
                          "Create Category"
                        )}
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>

              <Input
                placeholder="Search categories..."
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                className="w-64"
              />
            </div>

            {/* Mobile layout */}
            <div className="md:hidden space-y-4">
              <Dialog open={openCategory} onOpenChange={setOpenCategory}>
                <DialogTrigger asChild>
                  <Button className="w-full">New Category</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Category</DialogTitle>
                  </DialogHeader>
                  <Form {...form}>
                    <form
                      onSubmit={form.handleSubmit((data) => {
                        categoryMutation.mutate(data);
                        setOpenCategory(false);
                      })}
                      className="space-y-4"
                    >
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="color"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Color</FormLabel>
                            <FormControl>
                              <div className="flex gap-2">
                                <Input
                                  type="color"
                                  {...field}
                                  className="w-24"
                                />
                                <Input {...field} placeholder="#000000" />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className="w-full"
                        disabled={categoryMutation.isPending}
                      >
                        {categoryMutation.isPending ? (
                          <>
                            <EmojiLoader size="sm" className="mr-2" />
                            Creating...
                          </>
                        ) : (
                          "Create Category"
                        )}
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>

              <Input
                placeholder="Search categories..."
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                className="w-full"
              />
            </div>

            {/* Desktop table view */}
            <div className="hidden md:block rounded-md border">
              {isCategoriesLoading ? (
                <div className="flex justify-center py-8">
                  <EmojiLoader size="lg" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Color</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categories?.map((category: Category) => (
                      <TableRow key={category.id}>
                        <TableCell>{category.name}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div
                              className="w-6 h-6 rounded border"
                              style={{ backgroundColor: category.color }}
                            />
                            {category.color}
                            <Input
                              type="color"
                              value={category.color}
                              className="w-8 h-8 p-0 border-2 border-black cursor-pointer"
                              onChange={(e) => {
                                const color = e.target.value;
                                updateCategoryMutation.mutate({
                                  id: category.id,
                                  color,
                                });
                              }}
                            />
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              deleteCategoryMutation.mutate(category.id)
                            }
                            disabled={deleteCategoryMutation.isPending}
                          >
                            Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {!isCategoriesLoading && !categories?.length && (
                <div className="text-center py-8 text-gray-500">
                  No categories yet
                </div>
              )}
            </div>

            {/* Mobile card view */}
            <div className="grid gap-4 md:hidden">
              {isCategoriesLoading ? (
                <div className="flex justify-center py-8">
                  <EmojiLoader size="lg" />
                </div>
              ) : (
                categories?.map((category: Category) => (
                  <Card key={category.id} className="flex flex-col">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg leading-6">
                        {category.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col gap-3">
                      <div className="flex items-center gap-3">
                        <span className="text-muted-foreground text-sm">
                          Color:
                        </span>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-6 h-6 rounded border"
                            style={{ backgroundColor: category.color }}
                          />
                          <span className="font-medium text-sm">
                            {category.color}
                          </span>
                          <Input
                            type="color"
                            value={category.color}
                            className="w-8 h-8 p-0 border-2 border-black cursor-pointer"
                            onChange={(e) => {
                              const color = e.target.value;
                              updateCategoryMutation.mutate({
                                id: category.id,
                                color,
                              });
                            }}
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 mt-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() =>
                            deleteCategoryMutation.mutate(category.id)
                          }
                          disabled={deleteCategoryMutation.isPending}
                          className="w-full"
                        >
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
              {!isCategoriesLoading && !categories?.length && (
                <div className="text-center py-8 text-gray-500">
                  No categories yet
                </div>
              )}
            </div>

            {/* Categories Pagination */}
            {categoriesData && categoriesData.totalPages > 1 && (
              <div className="flex justify-center mt-4">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        onClick={() =>
                          setCategoriesPage((p) => Math.max(1, p - 1))
                        }
                        className={
                          categoriesPage === 1
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }
                      />
                    </PaginationItem>

                    {Array.from(
                      { length: categoriesData.totalPages },
                      (_, i) => i + 1,
                    ).map((page) => (
                      <PaginationItem key={page}>
                        <PaginationLink
                          onClick={() => setCategoriesPage(page)}
                          isActive={page === categoriesPage}
                          className="cursor-pointer"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    ))}

                    <PaginationItem>
                      <PaginationNext
                        onClick={() =>
                          setCategoriesPage((p) =>
                            Math.min(categoriesData.totalPages, p + 1),
                          )
                        }
                        className={
                          categoriesPage === categoriesData.totalPages
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}
          </TabsContent>

          <TabsContent value="websites" className="space-y-6">
            {/* Desktop layout - all on one line */}
            <div className="hidden md:flex justify-between items-center">
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button>New website</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Website</DialogTitle>
                  </DialogHeader>
                  <AdminWebsiteForm
                    categories={categories ?? []}
                    onSubmitSuccess={() => {
                      setOpen(false);
                      setShowPublished(true); // Keep on published view
                    }}
                    isAdminCreate={true}
                  />
                </DialogContent>
              </Dialog>

              <div className="flex items-center space-x-2">
                <Switch
                  id="published-toggle"
                  checked={showPublished}
                  onCheckedChange={setShowPublished}
                />
                <Label
                  htmlFor="published-toggle"
                  className="flex items-center gap-2"
                >
                  {showPublished ? (
                    <>
                      <Eye className="h-4 w-4" />
                      Published{" "}
                      {websitesData?.total ? `(${websitesData.total})` : ""}
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-4 w-4" />
                      Unpublished{" "}
                      {websitesData?.total ? `(${websitesData.total})` : ""}
                    </>
                  )}
                </Label>
              </div>

              <Input
                placeholder="Search websites..."
                value={websiteSearch}
                onChange={(e) => setWebsiteSearch(e.target.value)}
                className="w-64"
              />
            </div>

            {/* Mobile layout - 3 lines */}
            <div className="md:hidden space-y-4">
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full">New website</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Website</DialogTitle>
                  </DialogHeader>
                  <AdminWebsiteForm
                    categories={categories ?? []}
                    onSubmitSuccess={() => {
                      setOpen(false);
                      setShowPublished(true); // Keep on published view
                    }}
                    isAdminCreate={true}
                  />
                </DialogContent>
              </Dialog>

              <div className="flex items-center space-x-2">
                <Switch
                  id="published-toggle-mobile"
                  checked={showPublished}
                  onCheckedChange={setShowPublished}
                />
                <Label
                  htmlFor="published-toggle-mobile"
                  className="flex items-center gap-2"
                >
                  {showPublished ? (
                    <>
                      <Eye className="h-4 w-4" />
                      Published{" "}
                      {websitesData?.total ? `(${websitesData.total})` : ""}
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-4 w-4" />
                      Unpublished{" "}
                      {websitesData?.total ? `(${websitesData.total})` : ""}
                    </>
                  )}
                </Label>
              </div>

              <Input
                placeholder="Search websites..."
                value={websiteSearch}
                onChange={(e) => setWebsiteSearch(e.target.value)}
                className="w-full"
              />
            </div>

            {/* Desktop table view */}
            <div className="hidden lg:block">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <EmojiLoader size="lg" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Clicks</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {websites.map((website: Website) => {
                      const isPublished = website.publishedAt !== null;
                      const category = categories?.find(
                        (c: Category) => c.id === website.categoryId,
                      );

                      return (
                        <TableRow key={website.id}>
                          <TableCell className="font-medium max-w-xs">
                            <div className="truncate">{website.title}</div>
                            <div className="text-sm text-muted-foreground truncate">
                              <Link
                                href={website.url}
                                className="hover:underline"
                              >
                                {website.url}
                              </Link>
                            </div>
                          </TableCell>
                          <TableCell>{category?.name || "Unknown"}</TableCell>
                          <TableCell>{website.timeEstimate}min</TableCell>
                          <TableCell>{website.clicks}</TableCell>
                          <TableCell>
                            <Badge
                              variant={isPublished ? "default" : "secondary"}
                            >
                              {isPublished ? "Published" : "Unpublished"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant={isPublished ? "outline" : "default"}
                                size="sm"
                                onClick={() =>
                                  publishMutation.mutate({
                                    id: website.id,
                                    publish: !isPublished,
                                  })
                                }
                                disabled={publishMutation.isPending}
                                className="flex items-center gap-1"
                              >
                                {isPublished ? (
                                  <EyeOff className="h-3 w-3" />
                                ) : (
                                  <Eye className="h-3 w-3" />
                                )}
                                {isPublished ? "Unpublish" : "Publish"}
                              </Button>
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button variant="outline" size="sm">
                                    Edit
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Edit Website</DialogTitle>
                                  </DialogHeader>
                                  <AdminWebsiteForm
                                    initialData={website}
                                    categories={categories ?? []}
                                    onSubmitSuccess={() => setOpen(false)}
                                  />
                                </DialogContent>
                              </Dialog>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() =>
                                  deleteMutation.mutate(website.id)
                                }
                                disabled={deleteMutation.isPending}
                              >
                                Delete
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>

            {/* Mobile card view */}
            <div className="grid gap-4 md:grid-cols-2 lg:hidden">
              {websites.map((website: Website) => {
                const isPublished = website.publishedAt !== null;
                const category = categories?.find(
                  (c: Category) => c.id === website.categoryId,
                );

                return (
                  <Card key={website.id} className="flex flex-col">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-lg leading-6 line-clamp-2">
                          {website.title}
                        </CardTitle>
                        <Badge
                          variant={isPublished ? "default" : "secondary"}
                          className="shrink-0"
                        >
                          {isPublished ? "Published" : "Unpublished"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col gap-3">
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">
                            Category:
                          </span>
                          <div className="font-medium">
                            {category?.name || "Unknown"}
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Time:</span>
                          <div className="font-medium">
                            {website.timeEstimate}min
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Clicks:</span>
                          <div className="font-medium">{website.clicks}</div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Added:</span>
                          <div className="font-medium">
                            {formatDistance(
                              new Date(website.createdAt),
                              new Date(),
                              {
                                addSuffix: true,
                              },
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 mt-auto pt-2">
                        <Button
                          variant={isPublished ? "outline" : "default"}
                          size="sm"
                          onClick={() =>
                            publishMutation.mutate({
                              id: website.id,
                              publish: !isPublished,
                            })
                          }
                          disabled={publishMutation.isPending}
                          className="flex items-center gap-1 flex-1"
                        >
                          {isPublished ? (
                            <EyeOff className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                          {isPublished ? "Unpublish" : "Publish"}
                        </Button>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">
                              Edit
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Edit Website</DialogTitle>
                            </DialogHeader>
                            <AdminWebsiteForm
                              initialData={website}
                              categories={categories ?? []}
                              onSubmitSuccess={() => setOpen(false)}
                            />
                          </DialogContent>
                        </Dialog>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => deleteMutation.mutate(website.id)}
                          disabled={deleteMutation.isPending}
                        >
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {websitesData && websitesData.totalPages > 1 && (
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => setWebsitesPage((p) => Math.max(1, p - 1))}
                      className={
                        websitesPage === 1
                          ? "pointer-events-none opacity-50"
                          : "cursor-pointer"
                      }
                    />
                  </PaginationItem>
                  {[...Array(websitesData.totalPages)].map((_, i) => (
                    <PaginationItem key={i + 1}>
                      <PaginationLink
                        isActive={websitesPage === i + 1}
                        onClick={() => setWebsitesPage(i + 1)}
                        className="cursor-pointer"
                      >
                        {i + 1}
                      </PaginationLink>
                    </PaginationItem>
                  ))}
                  <PaginationItem>
                    <PaginationNext
                      onClick={() =>
                        setWebsitesPage((p) =>
                          Math.min(websitesData.totalPages, p + 1),
                        )
                      }
                      className={
                        websitesPage === websitesData.totalPages
                          ? "pointer-events-none opacity-50"
                          : "cursor-pointer"
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </TabsContent>

          <TabsContent value="contacts" className="space-y-6">
            {/* Desktop layout - all on one line */}
            <div className="hidden md:flex justify-between items-center">
              <Dialog open={openContact} onOpenChange={setOpenContact}>
                <DialogTrigger asChild>
                  <Button>New Contact</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Contact</DialogTitle>
                  </DialogHeader>
                  <Form {...contactForm}>
                    <form
                      onSubmit={contactForm.handleSubmit((data) => {
                        addContactMutation.mutate(data);
                        setOpenContact(false);
                      })}
                      className="space-y-4"
                    >
                      <FormField
                        control={contactForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                type="email"
                                placeholder="Enter email address"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className="w-full"
                        disabled={addContactMutation.isPending}
                      >
                        {addContactMutation.isPending ? (
                          <>
                            <EmojiLoader size="sm" className="mr-2" />
                            Adding...
                          </>
                        ) : (
                          "Add Contact"
                        )}
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>

              <div className="flex items-center space-x-2">
                <Switch
                  id="subscribed-toggle"
                  checked={showSubscribed}
                  onCheckedChange={setShowSubscribed}
                />
                <Label
                  htmlFor="subscribed-toggle"
                  className="flex items-center gap-2"
                >
                  {showSubscribed ? (
                    <>
                      <Eye className="h-4 w-4" />
                      Subscribed{" "}
                      {contactsData?.total ? `(${contactsData.total})` : ""}
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-4 w-4" />
                      Unsubscribed{" "}
                      {contactsData?.total ? `(${contactsData.total})` : ""}
                    </>
                  )}
                </Label>
              </div>

              <Input
                placeholder="Search contacts..."
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                className="w-64"
              />
            </div>

            {/* Mobile layout - 3 lines */}
            <div className="md:hidden space-y-4">
              <Dialog open={openContact} onOpenChange={setOpenContact}>
                <DialogTrigger asChild>
                  <Button className="w-full">New Contact</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Contact</DialogTitle>
                  </DialogHeader>
                  <Form {...contactForm}>
                    <form
                      onSubmit={contactForm.handleSubmit((data) => {
                        addContactMutation.mutate(data);
                        setOpenContact(false);
                      })}
                      className="space-y-4"
                    >
                      <FormField
                        control={contactForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                type="email"
                                placeholder="Enter email address"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className="w-full"
                        disabled={addContactMutation.isPending}
                      >
                        {addContactMutation.isPending ? (
                          <>
                            <EmojiLoader size="sm" className="mr-2" />
                            Adding...
                          </>
                        ) : (
                          "Add Contact"
                        )}
                      </Button>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>

              <div className="flex items-center space-x-2">
                <Switch
                  id="subscribed-toggle-mobile"
                  checked={showSubscribed}
                  onCheckedChange={setShowSubscribed}
                />
                <Label
                  htmlFor="subscribed-toggle-mobile"
                  className="flex items-center gap-2"
                >
                  {showSubscribed ? (
                    <>
                      <Eye className="h-4 w-4" />
                      Subscribed{" "}
                      {contactsData?.total ? `(${contactsData.total})` : ""}
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-4 w-4" />
                      Unsubscribed{" "}
                      {contactsData?.total ? `(${contactsData.total})` : ""}
                    </>
                  )}
                </Label>
              </div>

              <Input
                placeholder="Search contacts..."
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                className="w-full"
              />
            </div>

            {/* Desktop table view */}
            <div className="hidden md:block rounded-md border">
              {isContactsLoading ? (
                <div className="flex justify-center py-8">
                  <EmojiLoader size="lg" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Subscribed</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contacts?.map((contact: Contact) => (
                      <TableRow key={contact.id}>
                        <TableCell className="font-medium">
                          {contact.email}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <span
                              className={
                                contact.unsubscribedAt
                                  ? "text-red-500"
                                  : "text-green-500"
                              }
                            >
                              {contact.unsubscribedAt
                                ? "Unsubscribed"
                                : "Subscribed"}
                            </span>
                            <span className="text-sm text-gray-500">
                              (
                              {formatDistance(
                                new Date(contact.createdAt),
                                new Date(),
                                {
                                  addSuffix: true,
                                },
                              )}
                              )
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              deleteContactMutation.mutate(contact.id)
                            }
                            disabled={deleteContactMutation.isPending}
                          >
                            Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {!isContactsLoading && !contacts?.length && (
                <div className="text-center py-8 text-gray-500">
                  No contacts yet
                </div>
              )}
            </div>

            {/* Mobile card view */}
            <div className="grid gap-4 md:hidden">
              {isContactsLoading ? (
                <div className="flex justify-center py-8">
                  <EmojiLoader size="lg" />
                </div>
              ) : (
                contacts?.map((contact: Contact) => (
                  <Card key={contact.id} className="flex flex-col">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg leading-6">
                        {contact.email}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col gap-3">
                      <div className="flex items-center gap-3">
                        <span className="text-muted-foreground text-sm">
                          Status:
                        </span>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              contact.unsubscribedAt ? "destructive" : "default"
                            }
                          >
                            {contact.unsubscribedAt
                              ? "Unsubscribed"
                              : "Subscribed"}
                          </Badge>
                          <span className="text-sm text-gray-500">
                            (
                            {formatDistance(
                              new Date(contact.createdAt),
                              new Date(),
                              {
                                addSuffix: true,
                              },
                            )}
                            )
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() =>
                            deleteContactMutation.mutate(contact.id)
                          }
                          disabled={deleteContactMutation.isPending}
                          className="w-full"
                        >
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
              {!isContactsLoading && !contacts?.length && (
                <div className="text-center py-8 text-gray-500">
                  No contacts yet
                </div>
              )}
            </div>

            {/* Contacts Pagination */}
            {contactsData && contactsData.totalPages > 1 && (
              <div className="flex justify-center mt-4">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        onClick={() => {
                          const newPage = Math.max(1, contactsPage - 1);
                          setContactsPage(newPage);
                          updateUrl("contacts", newPage);
                        }}
                        className={
                          contactsPage === 1
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }
                      />
                    </PaginationItem>

                    {Array.from(
                      { length: contactsData.totalPages },
                      (_, i) => i + 1,
                    ).map((page) => (
                      <PaginationItem key={page}>
                        <PaginationLink
                          onClick={() => {
                            setContactsPage(page);
                            updateUrl("contacts", page);
                          }}
                          isActive={page === contactsPage}
                          className="cursor-pointer"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    ))}

                    <PaginationItem>
                      <PaginationNext
                        onClick={() => {
                          const newPage = Math.min(
                            contactsData.totalPages,
                            contactsPage + 1,
                          );
                          setContactsPage(newPage);
                          updateUrl("contacts", newPage);
                        }}
                        className={
                          contactsPage === contactsData.totalPages
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
