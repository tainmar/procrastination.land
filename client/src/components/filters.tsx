import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categoryEnum, timeEstimateEnum } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type FiltersProps = {
  category: string | null;
  timeEstimate: number | null;
  onCategoryChange: (category: string | null) => void;
  onTimeEstimateChange: (time: number | null) => void;
};

export default function Filters({
  category,
  timeEstimate,
  onCategoryChange,
  onTimeEstimateChange,
}: FiltersProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Filters</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Category</label>
          <Select
            value={category || "all"}
            onValueChange={(val) => onCategoryChange(val === "all" ? null : val)}
          >
            <SelectTrigger>
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categoryEnum.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Maximum Time</label>
          <Select
            value={timeEstimate?.toString() || "all"}
            onValueChange={(val) =>
              onTimeEstimateChange(val === "all" ? null : parseInt(val))
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Any duration" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any duration</SelectItem>
              {timeEstimateEnum.map((time) => (
                <SelectItem key={time.value} value={time.value.toString()}>
                  {time.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}