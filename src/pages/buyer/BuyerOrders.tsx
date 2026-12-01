import { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import {
  IconSearch,
  IconEye,
  IconStar,
  IconQrcode,
  IconChevronUp,
  IconChevronDown,
  IconArrowsUpDown,
} from "@tabler/icons-react";
import { RateFarmer } from "./RateFarmer";
import { useNavigate } from "react-router-dom";
import { BatchTraceabilityDialog } from "@/components/buyer/BatchTraceabilityDialog";
import { getBatchTraceability } from "@/services/traceabilityService";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { useAuth } from "@/contexts/AuthContext";
import type { MarketplaceOrder, MarketplaceOrderFilters } from "@/types/marketplace";
import { ErrorState } from "@/components/ui/error-state";

export function BuyerOrders() {
  const navigate = useNavigate();
  const { orders, fetchOrders, isLoading, error, setOrderFilters } = useMarketplace();
  const { user } = useAuth();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<MarketplaceOrder | null>(null);
  const [ratingDialogOpen, setRatingDialogOpen] = useState(false);
  const [traceabilityDialogOpen, setTraceabilityDialogOpen] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<string | undefined>(undefined);
  
  // Sorting state
  type SortField = "amount" | "quantity" | "status" | "date" | null;
  type SortDirection = "asc" | "desc" | null;
  const [sortField, setSortField] = useState<SortField>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);

  // Server-side filters: the caller's orders (backend scopes to the buyer) + status.
  // Search and sorting are applied client-side.
  const userId = user?.id;
  const orderFilters = useMemo<MarketplaceOrderFilters | null>(
    () =>
      userId
        ? {
            buyerId: userId,
            status: statusFilter !== "all" ? (statusFilter as MarketplaceOrderFilters["status"]) : undefined,
          }
        : null,
    [userId, statusFilter],
  );

  const loadOrders = useCallback(() => {
    if (orderFilters) void fetchOrders(orderFilters);
  }, [fetchOrders, orderFilters]);

  // Single fetch effect. fetchOrders' identity depends on the context's
  // orderFilters, so it is intentionally not a dependency here.
  useEffect(() => {
    if (!orderFilters) return;
    setOrderFilters(orderFilters);
  }, [orderFilters, setOrderFilters]);

  // Handle column sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      // Toggle direction if clicking the same column
      if (sortDirection === "asc") {
        setSortDirection("desc");
      } else if (sortDirection === "desc") {
        setSortField(null);
        setSortDirection(null);
      } else {
        setSortDirection("asc");
      }
    } else {
      // New column, start with ascending
      setSortField(field);
      setSortDirection("asc");
    }
  };

  // Apply client-side search filter and sorting
  const filteredOrders = useMemo(() => {
    let filtered = [...orders];

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (order) =>
          order.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
          order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
          order.variety.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply sorting
    if (sortField && sortDirection) {
      filtered.sort((a, b) => {
        let aValue: number | string;
        let bValue: number | string;

        switch (sortField) {
          case "amount":
            aValue = a.totalAmount || 0;
            bValue = b.totalAmount || 0;
            break;
          case "quantity":
            aValue = a.quantity || 0;
            bValue = b.quantity || 0;
            break;
          case "status":
            aValue = a.status || "";
            bValue = b.status || "";
            break;
          case "date":
            aValue = new Date(a.createdAt).getTime();
            bValue = new Date(b.createdAt).getTime();
            break;
          default:
            return 0;
        }

        // Handle comparison
        if (aValue < bValue) {
          return sortDirection === "asc" ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortDirection === "asc" ? 1 : -1;
        }
        return 0;
      });
    }

    return filtered;
  }, [orders, searchTerm, sortField, sortDirection]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "order_placed":
        return "bg-yellow-100 text-yellow-800";
      case "order_accepted":
        return "bg-blue-100 text-blue-800";
      case "payment_secured":
        return "bg-cyan-100 text-cyan-800";
      case "ready_to_process":
        return "bg-indigo-100 text-indigo-800";
      case "processing":
        return "bg-amber-100 text-amber-800";
      case "ready_for_collection":
        return "bg-teal-100 text-teal-800";
      case "released":
        return "bg-emerald-100 text-emerald-800";
      case "collected":
        return "bg-lime-100 text-lime-800";
      case "in_transit":
      case "at_aggregation":
        return "bg-purple-100 text-purple-800";
      case "quality_approved":
        return "bg-green-100 text-green-800";
      case "out_for_delivery":
        return "bg-orange-100 text-primary";
      case "delivered":
      case "completed":
        return "bg-green-100 text-green-800";
      case "rejected":
      case "disputed":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // Get sort icon for column header
  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <IconArrowsUpDown className="h-4 w-4 text-muted-foreground" />;
    }
    if (sortDirection === "asc") {
      return <IconChevronUp className="h-4 w-4 text-stone-600" />;
    }
    if (sortDirection === "desc") {
      return <IconChevronDown className="h-4 w-4 text-stone-600" />;
    }
    return <IconArrowsUpDown className="h-4 w-4 text-muted-foreground" />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">My Orders</h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">
            Track your purchases and order status
          </p>
        </div>
      </div>

     

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by order ID or variety..."
                className="pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value || "all")}>
              <SelectTrigger className="w-full md:w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="order_placed">Order Placed</SelectItem>
                <SelectItem value="order_accepted">Order Accepted</SelectItem>
                <SelectItem value="payment_secured">Payment Secured</SelectItem>
                <SelectItem value="ready_to_process">Ready to Process</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="ready_for_collection">Ready for Collection</SelectItem>
                <SelectItem value="released">Released</SelectItem>
                <SelectItem value="collected">Collected</SelectItem>
                <SelectItem value="in_transit">In Transit</SelectItem>
                <SelectItem value="at_aggregation">At Aggregation</SelectItem>
                <SelectItem value="quality_approved">Quality Approved</SelectItem>
                <SelectItem value="out_for_delivery">Out for Delivery</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardHeader>
          <CardTitle>Orders</CardTitle>
          <CardDescription>{filteredOrders.length} order(s) found</CardDescription>
        </CardHeader>
        <CardContent>
          <ErrorState message={error} onRetry={loadOrders} className="mb-4" />
          {isLoading && orders.length === 0 && (
            <p className="mb-4 text-sm text-muted-foreground">Loading orders...</p>
          )}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Variety</TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("quantity")}
                  >
                    <div className="flex items-center gap-2">
                      <span>Quantity</span>
                      {getSortIcon("quantity")}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("amount")}
                  >
                    <div className="flex items-center gap-2">
                      <span>Amount</span>
                      {getSortIcon("amount")}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("status")}
                  >
                    <div className="flex items-center gap-2">
                      <span>Status</span>
                      {getSortIcon("status")}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("date")}
                  >
                    <div className="flex items-center gap-2">
                      <span>Date</span>
                      {getSortIcon("date")}
                    </div>
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order) => (
                  <TableRow 
                    key={order.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/dashboard/buyer/orders/${order.id}`)}
                  >
                    <TableCell className="font-medium">{order.orderNumber}</TableCell>
                    <TableCell>{order.variety}</TableCell>
                    <TableCell>{order.quantity} kg</TableCell>
                    <TableCell className="font-semibold">
                      KES {order.totalAmount.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={getStatusColor(order.status)}>
                        {order.status.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {order.batchId && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBatchId(order.batchId);
                              setTraceabilityDialogOpen(true);
                            }}
                            title="View Batch History"
                          >
                            <IconQrcode className="h-4 w-4" />
                          </Button>
                        )}
                        {order.canRate && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrder(order);
                              setRatingDialogOpen(true);
                            }}
                          >
                            <IconStar className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/dashboard/buyer/orders/${order.id}`);
                          }}
                        >
                          <IconEye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>


      {/* Rating Dialog */}
      {selectedOrder && (
        <Dialog open={ratingDialogOpen} onOpenChange={setRatingDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <RateFarmer
              orderId={selectedOrder.id}
              farmerName={selectedOrder.farmerName}
              farmerId={selectedOrder.farmerId}
              variety={selectedOrder.variety}
              quantity={selectedOrder.totalQuantity || selectedOrder.quantity || 0}
              onRatingSubmitted={() => {
                setRatingDialogOpen(false);
                // Refresh orders to get updated canRate status
                loadOrders();
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Batch Traceability Dialog */}
      <BatchTraceabilityDialog
        open={traceabilityDialogOpen}
        onOpenChange={setTraceabilityDialogOpen}
        batchId={selectedBatchId}
        onLookup={getBatchTraceability}
      />
    </div>
  );
}

