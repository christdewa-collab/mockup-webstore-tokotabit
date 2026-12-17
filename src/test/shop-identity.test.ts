import { describe, expect, it } from "vitest";
import { profileMissing } from "@/lib/workflow";

const profile = {
  name: "Teknik Jaya",
  city: "Jakarta",
  description: "Perkakas",
  postalCode: "12345",
  whatsapp: "08123456789",
  pickupAddress: "Jakarta",
  hours: "09:00–17:00",
  returnPolicy: "Retur sesuai ketentuan",
};

describe("Mandatory image or typed shop logo", () => {
  it("requires an uploaded image when image mode is chosen, even with text present", () => {
    expect(profileMissing({ ...profile, logoMode: "image", logoText: "Teknik Jaya" })).toEqual([
      "Logo",
    ]);
    expect(
      profileMissing({ ...profile, logoMode: "image", logo: "data:image/png;base64,abc" }),
    ).toEqual([]);
  });
  it("requires non-empty typed text in text mode, even with an old image present", () => {
    expect(
      profileMissing({ ...profile, logoMode: "text", logoText: "  ", logo: "old.png" }),
    ).toEqual(["Logo"]);
    expect(profileMissing({ ...profile, logoMode: "text", logoText: "Teknik Jaya" })).toEqual([]);
  });
  it("does not treat default branding as a completed identity", () => {
    expect(profileMissing(profile)).toEqual(["Logo"]);
  });
});
