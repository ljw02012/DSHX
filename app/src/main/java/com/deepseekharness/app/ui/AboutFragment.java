package com.deepseekharness.app.ui;

import android.os.Bundle;
import android.view.*;
import android.widget.*;
import android.content.Intent;
import androidx.fragment.app.Fragment;
import com.deepseekharness.app.*;
import com.deepseekharness.app.util.UiText;

public final class AboutFragment extends Fragment {
  @Override
  public View onCreateView(LayoutInflater inflater, ViewGroup container, Bundle saved) {
    CardPage ui =
        new CardPage(
            requireContext(),
            UiText.choose("关于 DSHX", "About DSHX"),
            UiText.choose("DeepSeek Harness 安卓启动器 · MD3 Expressive", "DeepSeek Harness launcher for Android · MD3 Expressive"));
    LinearLayout hero = ui.card(CardTokens.Tier.ELEVATED);
    hero.setGravity(Gravity.CENTER_HORIZONTAL);
    ImageView mark = new ImageView(requireContext());
    mark.setImageResource(R.drawable.dsha_brand);
    mark.setScaleType(ImageView.ScaleType.CENTER_CROP);
    mark.setBackgroundResource(R.drawable.bg_shell_brand);
    mark.setClipToOutline(true);
    mark.setPadding(ui.dp(10), ui.dp(10), ui.dp(10), ui.dp(10));
    mark.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
    hero.addView(mark, new LinearLayout.LayoutParams(ui.dp(104), ui.dp(104)));
    TextView brand = ui.text("DSHX", 34, R.color.shell_text);
    brand.setTypeface(null, android.graphics.Typeface.BOLD);
    brand.setLetterSpacing(-0.02f);
    brand.setGravity(Gravity.CENTER);
    brand.setPadding(0, ui.dp(14), 0, ui.dp(6));
    hero.addView(brand);
    TextView version =
        ui.text(
            "DeepSeek Harness for Android\n"
                + BuildConfig.VERSION_NAME
                + " · "
                + BuildConfig.VERSION_CODE,
            13,
            R.color.shell_text_secondary);
    version.setGravity(Gravity.CENTER);
    version.setLineSpacing(ui.dp(2), 1);
    version.setPadding(0, 0, 0, ui.dp(8));
    hero.addView(version);
    TextView author = ui.text(UiText.choose("作者 · aaa67", "Author · aaa67"), 15, R.color.shell_accent);
    author.setTypeface(null, android.graphics.Typeface.BOLD);
    author.setGravity(Gravity.CENTER);
    author.setLetterSpacing(0.02f);
    android.graphics.drawable.GradientDrawable authorChip = new android.graphics.drawable.GradientDrawable();
    authorChip.setCornerRadius(ui.dp(999));
    authorChip.setColor(requireContext().getColor(R.color.shell_accent_tonal));
    author.setBackground(authorChip);
    author.setPadding(ui.dp(14), ui.dp(6), ui.dp(14), ui.dp(6));
    hero.addView(author);

    ui.label(UiText.choose("应用信息", "App info"));
    LinearLayout metadata = ui.card(CardTokens.Tier.FILLED);
    ui.kv(metadata, UiText.choose("作者", "Author"), "aaa67");
    ui.kv(metadata, UiText.choose("包名", "Package"), BuildConfig.APPLICATION_ID);
    ui.kv(metadata, UiText.choose("当前版本", "Edition"), UiText.choose("标准版 · Android 11+", "Standard · Android 11+"));
    ui.kv(metadata, "DSH", com.deepseekharness.app.util.Constants.DSH_VERSION);
    ui.kv(metadata, UiText.choose("架构", "Architecture"), "arm64-v8a");
    ui.kv(metadata, UiText.choose("开源许可", "License"), "MIT");

    ui.label(UiText.choose("项目与许可", "Project & license"));
    LinearLayout links = ui.card(CardTokens.Tier.OUTLINED);
    ui.entry(
        links,
        UiText.choose("项目仓库", "Repository"),
        android.net.Uri.parse(AboutDialog.GITHUB_URL).getHost()
            + android.net.Uri.parse(AboutDialog.GITHUB_URL).getPath(),
        R.drawable.ic_ui_link,
        () -> AboutDialog.openBrowser(requireContext(), AboutDialog.GITHUB_URL));
    ui.entry(
        links,
        UiText.choose("问题反馈", "Issue tracker"),
        "GitHub Issues",
        R.drawable.ic_ui_chat,
        () -> AboutDialog.openBrowser(requireContext(), AboutDialog.GITHUB_URL + "/issues"));
    ui.entry(
        links,
        UiText.choose("开源许可", "Open-source licenses"),
        UiText.choose("DSHX 与随包第三方组件", "DSHX and bundled components"),
        R.drawable.ic_recovery_document,
        this::showLicenses);
    ui.footer.setVisibility(View.GONE);
    return ui.root;
  }

  private void showLicenses() {
    try {
      String[] listed = requireContext().getAssets().list("licenses");
      if (listed == null || listed.length > 128) throw new java.io.IOException("LICENSE_INDEX");
      String[] names =
          java.util.Arrays.stream(listed)
              .filter(name -> name.matches("[A-Za-z0-9_.-]+\\.txt"))
              .sorted()
              .toArray(String[]::new);
      new DshaDialogBuilder(requireContext())
          .setTitle(UiText.choose("随包许可全文", "Bundled license texts"))
          .setItems(names, (dialog, index) -> showLicense(names[index]))
          .setNegativeButton(android.R.string.cancel, null)
          .show();
    } catch (java.io.IOException failure) {
      Toast.makeText(
              requireContext(),
              UiText.choose("无法读取随包许可清单。", "Unable to read the bundled license list."),
              Toast.LENGTH_LONG)
          .show();
    }
  }

  private void showLicense(String name) {
    final View owner = getView();
    final android.content.res.AssetManager assets = requireContext().getAssets();
    new Thread(
            () -> {
              String content;
              try (var in = assets.open("licenses/" + name);
                  var out = new java.io.ByteArrayOutputStream()) {
                byte[] bytes = new byte[8192];
                int count;
                while ((count = in.read(bytes)) != -1) {
                  if (out.size() + count > 1024 * 1024)
                    throw new java.io.IOException("LICENSE_SIZE");
                  out.write(bytes, 0, count);
                }
                content = out.toString("UTF-8");
              } catch (java.io.IOException failure) {
                content = UiText.choose("无法读取此许可全文。", "Unable to read this license text.");
              }
              final String text = content;
              new android.os.Handler(android.os.Looper.getMainLooper())
                  .post(
                      () -> {
                        if (!isAdded() || getView() != owner) return;
                        CardSheet.show(requireContext(), name, text);
                      });
            },
            "license-read")
        .start();
  }
}
