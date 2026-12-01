import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { IconEdit, IconTrash, IconPlus, IconSeeding, IconPhoto, IconX, IconLoader2 } from "@tabler/icons-react";
import { useInput } from "@/contexts/InputContext";
import { useAuth } from "@/contexts/AuthContext";
import { ErrorState } from "@/components/ui/error-state";
import { uploadImage, getImageFullUrl } from "@/services/uploadService";
import { showError } from "@/lib/toast";
import type { Input as InputType, InputCategory } from "@/types/input";

export default function InputManagement() {
  const { inputs, fetchInputs: fetchAllInputs, createInput, updateInput, deleteInput, isLoading, error } = useInput();
  const { user } = useAuth();
  const providerId = user?.id;
  // Providers manage only their own products (backend returns 403 for others').
  const fetchInputs = useCallback(
    () => (providerId ? fetchAllInputs({ providerId }) : Promise.resolve()),
    [fetchAllInputs, providerId],
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingInput, setEditingInput] = useState<InputType | null>(null);

  // Fetch inputs on mount
  useEffect(() => {
    void fetchInputs();
    // fetchAllInputs identity changes with context filters; only refetch when the provider changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerId]);

  const [formData, setFormData] = useState({
    name: "",
    category: "",
    description: "",
    price: "",
    unit: "",
    stock: "",
    minStock: "",
    image: "",
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const categories = [
    "Planting Material",
    "Fertilizer",
    "Soil Amendment",
    "Pesticide",
    "Tools & Equipment",
    "Training Materials",
  ];

  const units = ["cutting", "kg", "liter", "piece", "book", "bundle"];

  const handleAddInput = () => {
    setEditingInput(null);
    setFormData({
      name: "",
      category: "",
      description: "",
      price: "",
      unit: "",
      stock: "",
      minStock: "",
      image: "",
    });
    setImagePreview(null);
    setDialogOpen(true);
  };

  const handleEditInput = (input: InputType) => {
    setEditingInput(input);
    setFormData({
      name: input.name,
      category: input.category,
      description: input.description || "",
      price: input.price.toString(),
      unit: input.unit,
      stock: input.stock.toString(),
      minStock: input.minimumStock?.toString() || "",
      image: input.images && input.images.length > 0 ? input.images[0] : "",
    });
    setImagePreview(input.images && input.images.length > 0 ? input.images[0] : null);
    setDialogOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showError("Invalid file", "Please select an image file (JPEG, PNG, WebP, GIF)");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showError("File too large", "Image should be less than 10MB");
      return;
    }

    setUploadingPhoto(true);
    try {
      const { url } = await uploadImage(file);
      setFormData((prev) => ({ ...prev, image: url }));
      setImagePreview(url);
    } catch (err) {
      showError("Upload failed", err instanceof Error ? err.message : "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleRemovePhoto = () => {
    setImagePreview(null);
    setFormData((prev) => ({ ...prev, image: "" }));
  };

  const handleSaveInput = async () => {
    try {
      const inputData: Partial<InputType> = {
        name: formData.name,
        category: formData.category as InputCategory,
        description: formData.description,
        price: parseFloat(formData.price),
        unit: formData.unit,
        stock: parseInt(formData.stock),
        minimumStock: parseInt(formData.minStock),
        status:
          parseInt(formData.stock) === 0
            ? "out_of_stock"
            : parseInt(formData.stock) < parseInt(formData.minStock)
            ? "inactive"
            : "active",
        images: formData.image ? [formData.image] : [],
      };

      if (editingInput) {
        await updateInput(editingInput.id, inputData);
      } else {
        await createInput(inputData);
      }

      setDialogOpen(false);
      setEditingInput(null);
      setFormData({
        name: "",
        category: "",
        description: "",
        price: "",
        unit: "",
        stock: "",
        minStock: "",
        image: "",
      });
      setImagePreview(null);
      // Refresh inputs
      await fetchInputs();
    } catch (error) {
      console.error("Failed to save input:", error);
      alert("Failed to save input. Please try again.");
    }
  };

  const handleDeleteInput = async (id: string) => {
    if (confirm("Are you sure you want to delete this input?")) {
      try {
        await deleteInput(id);
        // Refresh inputs
        await fetchInputs();
      } catch (error) {
        console.error("Failed to delete input:", error);
        alert("Failed to delete input. Please try again.");
      }
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "available":
        return <Badge className="bg-success text-success-foreground">Available</Badge>;
      case "low_stock":
        return <Badge className="bg-warning text-warning-foreground">Low Stock</Badge>;
      case "out_of_stock":
        return <Badge className="bg-destructive text-destructive-foreground">Out of Stock</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Input Management</h1>
          <p className="text-muted-foreground mt-1">
            Manage your agricultural inputs and inventory
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger
            render={
              <Button onClick={handleAddInput}>
                <IconPlus className="mr-2 h-4 w-4" />
                Add New Input
              </Button>
            }
          />
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingInput ? "Edit Input" : "Add New Input"}
              </DialogTitle>
              <DialogDescription>
                {editingInput
                  ? "Update the input details"
                  : "Add a new agricultural input to your inventory"}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Input Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="e.g., OFSP Vines (Kenya)"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Category *</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) =>
                      setFormData({ ...formData, category: value })
                    }
                  >
                    <SelectTrigger id="category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Describe the input..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price">Price (KES) *</Label>
                  <Input
                    id="price"
                    type="number"
                    value={formData.price}
                    onChange={(e) =>
                      setFormData({ ...formData, price: e.target.value })
                    }
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unit">Unit *</Label>
                  <Select
                    value={formData.unit}
                    onValueChange={(value) =>
                      setFormData({ ...formData, unit: value })
                    }
                  >
                    <SelectTrigger id="unit">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {units.map((unit) => (
                        <SelectItem key={unit} value={unit}>
                          {unit}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="stock">Current Stock *</Label>
                  <Input
                    id="stock"
                    type="number"
                    value={formData.stock}
                    onChange={(e) =>
                      setFormData({ ...formData, stock: e.target.value })
                    }
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="minStock">Minimum Stock Level *</Label>
                <Input
                  id="minStock"
                  type="number"
                  value={formData.minStock}
                  onChange={(e) =>
                    setFormData({ ...formData, minStock: e.target.value })
                  }
                  placeholder="0"
                />
              </div>

              {/* Photo Upload */}
              <div className="space-y-2">
                <Label>Input Photo</Label>
                <div className="space-y-4">
                  {imagePreview ? (
                    <div className="relative border rounded-lg p-4">
                      <img
                        src={getImageFullUrl(imagePreview)}
                        alt="Input preview"
                        className="w-full h-48 object-contain rounded-lg bg-muted"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemovePhoto}
                        className="absolute top-2 right-2 bg-background/80 hover:bg-background"
                      >
                        <IconX className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed rounded-lg p-6 text-center">
                      <input
                        type="file"
                        id="photo-upload"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <label
                        htmlFor="photo-upload"
                        className="cursor-pointer flex flex-col items-center gap-2"
                      >
                        <IconPhoto className="h-8 w-8 text-muted-foreground" />
                        <span className="text-sm font-medium">Click to upload photo</span>
                        <span className="text-xs text-muted-foreground">PNG, JPG up to 10MB</span>
                      </label>
                    </div>
                  )}
                  {uploadingPhoto && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <IconLoader2 className="h-4 w-4 animate-spin" />
                      Uploading photo...
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-6">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveInput}>
                  {editingInput ? "Update Input" : "Add Input"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Inputs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Your Inputs</CardTitle>
          <CardDescription>
            Showing {inputs.length} input{inputs.length !== 1 ? "s" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ErrorState message={error} onRetry={() => void fetchInputs()} className="mb-4" />
          {isLoading && inputs.length === 0 && (
            <p className="mb-4 text-sm text-muted-foreground">Loading inputs...</p>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Photo</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inputs.map((input) => (
                <TableRow key={input.id}>
                  <TableCell>
                    {input.images && input.images.length > 0 ? (
                      <img
                        src={getImageFullUrl(input.images[0])}
                        alt={input.name}
                        className="w-12 h-12 object-cover rounded-md"
                      />
                    ) : (
                      <div className="w-12 h-12 bg-muted rounded-md flex items-center justify-center">
                        <IconSeeding className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div>
                        <div className="font-medium">{input.name}</div>
                        <div className="text-sm text-muted-foreground line-clamp-1">
                          {input.description}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{input.category}</TableCell>
                  <TableCell>
                    KES {input.price}/{input.unit}
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{input.stock} {input.unit}s</div>
                      <div className="text-xs text-muted-foreground">
                        Min: {input.minimumStock || 0}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(input.status)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleEditInput(input)}
                      >
                        <IconEdit className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteInput(input.id)}
                      >
                        <IconTrash className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

