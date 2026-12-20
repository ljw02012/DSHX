package com.deepseekharness.app.ui;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.PopupWindow;
import android.widget.TextView;

import com.deepseekharness.app.R;
import com.deepseekharness.app.util.QuickActions;
import com.deepseekharness.app.util.UiText;

import java.util.function.Consumer;

/**
 * 顶栏「+」气泡弹窗：把下载记录、关于 DSHX 与启动页的运行环境 / 访问地址收拢到一个轻量气泡，
 * 点按「+」后从右上角锚点带缩放淡入动画展开；点按外部、返回键或再次点按「+」都会关闭。
 */
final class QuickActionsBubble {

  interface Listener {
    void onAction(QuickActions.Action action);

    void onDismissed();
  }

  private final PopupWindow window;

  private QuickActionsBubble(PopupWindow window) {
    this.window = window;
  }

  /** 在锚点（顶栏「+」）下方弹出气泡；launchPage 决定是否出现运行环境 / 访问地址两项。 */
  static QuickActionsBubble show(
      Activity activity, View anchor, boolean launchPage, Listener listener) {
    View root = LayoutInflater.from(activity).inflate(R.layout.popup_quick_actions, null, false);
    PopupWindow window = new PopupWindow(activity);
    window.setContentView(root);
    window.setWidth(ViewGroup.LayoutParams.MATCH_PARENT);
    window.setHeight(ViewGroup.LayoutParams.MATCH_PARENT);
    window.setFocusable(true);
    window.setOutsideTouchable(false);
    window.setInputMethodMode(PopupWindow.INPUT_METHOD_NOT_NEEDED);
    window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
    window.setAnimationStyle(R.style.Animation_DSHX_Sheet);
    QuickActionsBubble bubble = new QuickActionsBubble(window);
    bind(
        root,
        launchPage,
        action -> {
          if (window.isShowing()) window.dismiss();
          listener.onAction(action);
        },
        window::dismiss);
    root.setOnClickListener(ignored -> window.dismiss());
    window.setOnDismissListener(listener::onDismissed);
    bubble.showSheet(anchor);
    return bubble;
  }

  /**
   * 绑定文案、可见性与点击；拆出来便于单测直接驱动气泡内容，不依赖真实 PopupWindow 窗口。
   *
   * @param onAction 点按菜单项后的业务动作
   * @param dismiss 关闭气泡
   */
  static void bind(
      View root, boolean launchPage, Consumer<QuickActions.Action> onAction, Runnable dismiss) {
    TextView title = root.findViewById(R.id.quick_actions_title);
    if (title != null) title.setText(UiText.choose("快捷操作", "Quick actions"));
    TextView subtitle = root.findViewById(R.id.quick_actions_subtitle);
    if (subtitle != null)
      subtitle.setText(UiText.choose("工作台与 DSHX 常用入口", "Workbench and DSHX shortcuts"));
    TextView workbench = root.findViewById(R.id.quick_actions_section_workbench);
    if (workbench != null) workbench.setText(UiText.choose("工作台", "Workbench"));
    TextView dshx = root.findViewById(R.id.quick_actions_section_dshx);
    if (dshx != null) dshx.setText(UiText.raw("DSHX"));
    bindRow(
        root,
        R.id.quick_action_downloads,
        R.id.quick_action_downloads_label,
        0,
        UiText.choose("下载记录", "Downloads"),
        null,
        QuickActions.Action.DOWNLOADS,
        onAction,
        dismiss);
    bindRow(
        root,
        R.id.quick_action_about,
        R.id.quick_action_about_label,
        0,
        UiText.choose("关于 DSHX", "About DSHX"),
        null,
        QuickActions.Action.ABOUT,
        onAction,
        dismiss);
    bindRow(
        root,
        R.id.quick_action_environment,
        R.id.quick_action_environment_label,
        0,
        UiText.choose("运行环境 · 检查与维护", "Runtime environment · inspect and repair"),
        null,
        QuickActions.Action.ENVIRONMENT,
        onAction,
        dismiss);
    bindRow(
        root,
        R.id.quick_action_address,
        R.id.quick_action_address_label,
        R.id.quick_action_address_sub,
        UiText.choose("访问地址", "Access addresses"),
        UiText.choose("查看本机与局域网地址", "Local and LAN addresses"),
        QuickActions.Action.ADDRESS,
        onAction,
        dismiss);

    int launchOnly = launchPage ? View.VISIBLE : View.GONE;
    root.findViewById(R.id.quick_action_environment).setVisibility(launchOnly);
    root.findViewById(R.id.quick_action_address).setVisibility(launchOnly);
    if (workbench != null) workbench.setVisibility(launchOnly);
    // Two groups in the sheet: Workbench first (launch page only), then global DSHX shortcuts.
    root.findViewById(R.id.quick_action_divider_environment).setVisibility(launchOnly);
    root.findViewById(R.id.quick_action_divider_about).setVisibility(launchOnly);
    root.findViewById(R.id.quick_action_divider_downloads).setVisibility(View.VISIBLE);
  }

  private static void bindRow(
      View root,
      int rowId,
      int labelId,
      int subtitleId,
      CharSequence label,
      CharSequence subtitle,
      QuickActions.Action action,
      Consumer<QuickActions.Action> onAction,
      Runnable dismiss) {
    View row = root.findViewById(rowId);
    ((TextView) root.findViewById(labelId)).setText(label);
    if (subtitleId != 0 && subtitle != null) {
      ((TextView) root.findViewById(subtitleId)).setText(subtitle);
    }
    row.setContentDescription(label);
    row.setOnClickListener(
        ignored -> {
          dismiss.run();
          onAction.accept(action);
        });
  }

  void dismiss() {
    if (window.isShowing()) window.dismiss();
  }

  private void showSheet(View anchor) {
    View card = window.getContentView().findViewById(R.id.quick_actions_card);
    if (card != null) {
      float density = anchor.getResources().getDisplayMetrics().density;
      card.setTranslationY(42f * density);
      card.setAlpha(0f);
      card.animate()
          .translationY(0f)
          .alpha(1f)
          .setDuration(240L)
          .setInterpolator(new android.view.animation.DecelerateInterpolator())
          .start();
    }
    window.showAtLocation(anchor, android.view.Gravity.BOTTOM, 0, 0);
  }
}
