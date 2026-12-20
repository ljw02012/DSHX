package com.deepseekharness.app.util;

import org.junit.Test;
import static org.junit.Assert.*;

public class UpdateLocationsTest {
  @Test
  public void onlyOfficialReleasePagesAndArtifactPathsAreAccepted() {
    assertTrue(UpdateLocations.page("https://github.com/DSHX-APP/DSHX/releases/latest"));
    assertTrue(UpdateLocations.page("https://github.com/DSHX-APP/DSHX/releases/tag/v0.3.1"));
    assertTrue(
        UpdateLocations.artifact(
            "https://github.com/DSHX-APP/DSHX/releases/download/v0.3.1/DSHX-0.3.1.apk"));
    for (String url :
        new String[] {
          "https://evil.example/a.apk",
          "https://github.com/other/DSHX/releases/download/v1/a.apk",
          "https://github.com/DSHX-APP/DSHX/a.apk",
          "http://github.com/DSHX-APP/DSHX/releases/download/v1/a.apk",
          "https://user@github.com/DSHX-APP/DSHX/releases/download/v1/a.apk",
          "https://github.com:444/DSHX-APP/DSHX/releases/download/v1/a.apk",
          "https://github.com/DSHX-APP/DSHX/releases/download/v1/../a.apk",
          "https://github.com/DSHX-APP/DSHX/releases/download/v1/a%2fb.apk"
        }) assertFalse(url, UpdateLocations.artifact(url));
    assertFalse(
        UpdateLocations.page("https://github.com/DSHX-APP/DSHX/releases/tag/v1?redirect=evil"));
  }

  @Test
  public void feedCannotRedirectToAnArtifactOrAnotherMetadataPath() {
    assertTrue(
        UpdateLocations.redirect(UpdateLocations.FEED, "https://raw.githubusercontent.com/DSHX-APP/DSHX/main/update-feed.json"));
    assertFalse(UpdateLocations.redirect(UpdateLocations.FEED, "https://raw.githubusercontent.com/DSHX-APP/DSHX/main/other.json"));
    assertFalse(
        UpdateLocations.redirect(
            UpdateLocations.FEED, "https://github.com/DSHX-APP/DSHX/releases/download/v1/a.apk"));
  }

  @Test
  public void cdnIsAcceptedOnlyAsAnArtifactRedirect() {
    String apk = "https://github.com/DSHX-APP/DSHX/releases/download/v0.3.1/DSHX-0.3.1.apk";
    String cdn =
        "https://release-assets.githubusercontent.com/github-production-release-asset/1/a?signature=synthetic";
    assertFalse(UpdateLocations.artifact(cdn));
    assertTrue(UpdateLocations.redirect(apk, cdn));
    assertFalse(UpdateLocations.redirect(UpdateLocations.FEED, cdn));
    assertFalse(
        UpdateLocations.redirect(
            apk, "https://raw.githubusercontent.com/DSHX-APP/DSHX/a.apk"));
  }

  @Test
  public void notesStayBoundedPlainTextWithoutStatusSpoofingControls() {
    assertEquals("<b>text</b>\nline", UpdateLocations.notes("<b>text</b>\r\nline\u0000\u202e"));
    assertEquals(8192, UpdateLocations.notes("x".repeat(20000)).length());
  }

  @Test
  public void unsafeAndMissingReleasePageFallsBackToTheOfficialPage() {
    for (String value :
        new String[] {
          null,
          "",
          "https://evil.example/",
          "https://github.com/other/repo/releases",
          "javascript:alert(1)"
        }) assertEquals(UpdateLocations.DEFAULT_PAGE, UpdateLocations.releasePage(value));
    String official = "https://github.com/DSHX-APP/DSHX/releases/tag/v0.3.1";
    assertEquals(official, UpdateLocations.releasePage(official));
  }
}
