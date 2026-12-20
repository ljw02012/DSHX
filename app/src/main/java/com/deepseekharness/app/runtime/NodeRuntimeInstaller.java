package com.deepseekharness.app.runtime;

import android.content.Context;
import com.deepseekharness.app.backup.AndroidBackupFileSystem;
import com.deepseekharness.app.backup.BackupFileSystem;
import com.deepseekharness.app.util.FileIntegrity;
import com.deepseekharness.app.util.ManagedRuntimeLayout;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** 安装经运行时描述符固定的 Node.js 官方 Linux arm64/glibc 发行目录。 */
final class NodeRuntimeInstaller {
  private static final Object LOCK = new Object();
  private static final String ARCHIVE_TOP =
      "node-v" + ManagedRuntimeLayout.NODE_VERSION + "-linux-arm64";
  private static final String STAGE = "usr/local/lib/.dsha-node-stage";
  private static final String PREVIOUS = "usr/local/lib/.dsha-node-previous";
  private static final String LAUNCHER_PREVIOUS = "usr/local/bin/.dsha-node-launcher-previous";
  private static final long ARCHIVE_LIMIT = 128L * 1024 * 1024;

  private NodeRuntimeInstaller() {}

  static void install(Context context, File requestedRoot) throws IOException {
    GuestScriptBudget.checkpoint();
    File root = RuntimeAssetFiles.root(context, requestedRoot);
    synchronized (LOCK) {
      GuestScriptBudget.checkpoint();
      String expected = expectedDigest(context);
      try (InputStream input = openArchive(context)) {
        FileIntegrity.Result actual = FileIntegrity.copy(input, null, ARCHIVE_LIMIT);
        if (!expected.equals(actual.sha256)) throw new IOException("NODE_RUNTIME_ARCHIVE_DIGEST");
      }

      BackupFileSystem fs = new AndroidBackupFileSystem();
      fs.parents(root, "usr/local/lib/.dsha-node-stage-placeholder");
      File staging = fs.child(root, STAGE);
      File target = fs.child(root, ManagedRuntimeLayout.NODE_ROOT);
      File previous = fs.child(root, PREVIOUS);
      fs.parents(root, LAUNCHER_PREVIOUS);
      File launcher = fs.child(root, ManagedRuntimeLayout.NODE_EXECUTABLE);
      File launcherPrevious = fs.child(root, LAUNCHER_PREVIOUS);
      recoverPrevious(fs, root, target, previous);
      recoverLauncher(fs, root, launcher, launcherPrevious);
      removeIfPresent(fs, root, staging);
      fs.directory(staging);
      try {
        try (InputStream input = GuestScriptBudget.guard(openArchive(context))) {
          TarGzipExtractor.extractSelected(
              input,
              staging,
              0,
              name -> name.equals(ARCHIVE_TOP) || name.startsWith(ARCHIVE_TOP + "/"),
              fs);
        }
        File extracted = new File(staging, ARCHIVE_TOP);
        verifyDistribution(fs, extracted);
        BackupFileSystem.Node old = fs.stat(target);
        if (!old.type.equals("MISSING") && !old.type.equals("DIRECTORY"))
          throw new IOException("NODE_RUNTIME_TARGET_TYPE");
        if (old.type.equals("DIRECTORY")) fs.move(target, previous);
        try {
          fs.move(extracted, target);
        } catch (IOException publication) {
          if (fs.stat(target).type.equals("MISSING")
              && fs.stat(previous).type.equals("DIRECTORY")) fs.move(previous, target);
          throw publication;
        }
        removeIfPresent(fs, root, previous);
        installLauncher(context, fs, root, launcher, launcherPrevious);
      } finally {
        removeIfPresent(fs, root, staging);
      }
      GuestScriptBudget.checkpoint();
    }
  }

  private static void recoverPrevious(
      BackupFileSystem fs, File root, File target, File previous) throws IOException {
    BackupFileSystem.Node saved = fs.stat(previous), current = fs.stat(target);
    if (saved.type.equals("MISSING")) return;
    if (!saved.type.equals("DIRECTORY")) throw new IOException("NODE_RUNTIME_PREVIOUS_TYPE");
    if (current.type.equals("MISSING")) fs.move(previous, target);
    else if (current.type.equals("DIRECTORY")) removeIfPresent(fs, root, previous);
    else throw new IOException("NODE_RUNTIME_TARGET_TYPE");
  }

  private static void verifyDistribution(BackupFileSystem fs, File directory) throws IOException {
    if (!fs.stat(directory).type.equals("DIRECTORY"))
      throw new IOException("NODE_RUNTIME_ROOT_MISSING");
    File node = new File(directory, "bin/node");
    BackupFileSystem.Node binary = fs.stat(node);
    if (!binary.type.equals("FILE") || binary.size <= 0 || (binary.mode & 0111) == 0)
      throw new IOException("NODE_RUNTIME_EXECUTABLE_MISSING");
    if (!fs.stat(new File(directory, "include/node/node.h")).type.equals("FILE")
        || !fs.stat(new File(directory, "LICENSE")).type.equals("FILE"))
      throw new IOException("NODE_RUNTIME_DISTRIBUTION_INCOMPLETE");
  }

  private static void recoverLauncher(
      BackupFileSystem fs, File root, File launcher, File previous) throws IOException {
    BackupFileSystem.Node saved = fs.stat(previous), current = fs.stat(launcher);
    if (saved.type.equals("MISSING")) return;
    if (!saved.type.equals("LINK") && !saved.type.equals("FILE"))
      throw new IOException("NODE_RUNTIME_LAUNCHER_PREVIOUS_TYPE");
    if (current.type.equals("MISSING")) fs.move(previous, launcher);
    else if (current.type.equals("LINK") || current.type.equals("FILE"))
      removeIfPresent(fs, root, previous);
    else throw new IOException("NODE_RUNTIME_LAUNCHER_TYPE");
  }

  private static void installLauncher(
      Context context,
      BackupFileSystem fs,
      File root,
      File launcher,
      File previous)
      throws IOException {
    BackupFileSystem.Node current = fs.stat(launcher);
    if (!current.type.equals("MISSING")
        && !current.type.equals("FILE")
        && !current.type.equals("LINK")) throw new IOException("NODE_RUNTIME_LAUNCHER_TYPE");
    boolean movedLink = current.type.equals("LINK");
    if (movedLink) fs.move(launcher, previous);
    try {
      RuntimeAssetFiles.write(
          context, launcher, wrapper().getBytes(StandardCharsets.UTF_8), true);
    } catch (IOException failure) {
      if (movedLink
          && fs.stat(launcher).type.equals("MISSING")
          && fs.stat(previous).type.equals("LINK")) fs.move(previous, launcher);
      throw failure;
    }
    removeIfPresent(fs, root, previous);
  }

  private static void removeIfPresent(BackupFileSystem fs, File root, File target)
      throws IOException {
    if (!fs.stat(target).type.equals("MISSING")) {
      String relative = target.getAbsolutePath().substring(root.getAbsolutePath().length() + 1)
          .replace(File.separatorChar, '/');
      fs.removeOwned(root, relative);
    }
  }

  private static String expectedDigest(Context context) throws IOException {
    try (InputStream input = context.getAssets().open("runtime-descriptor.json");
        ByteArrayOutputStream output = new ByteArrayOutputStream()) {
      byte[] buffer = new byte[8192];
      int count;
      while ((count = input.read(buffer)) != -1) {
        if (output.size() + count > 2 * 1024 * 1024)
          throw new IOException("NODE_RUNTIME_DESCRIPTOR_LIMIT");
        output.write(buffer, 0, count);
      }
      JSONObject descriptor = new JSONObject(output.toString("UTF-8"));
      JSONObject inputs = descriptor.getJSONObject("inputs");
      String digest = inputs.getString(ManagedRuntimeLayout.NODE_ARCHIVE);
      if (!digest.matches("[a-f0-9]{64}")) throw new IOException("NODE_RUNTIME_DESCRIPTOR_PIN");
      return digest;
    } catch (JSONException error) {
      throw new IOException("NODE_RUNTIME_DESCRIPTOR", error);
    }
  }

  private static InputStream openArchive(Context context) throws IOException {
    try {
      return context.getAssets().open("node-runtime.bin");
    } catch (IOException missingPackagedName) {
      return context.getAssets().open(ManagedRuntimeLayout.NODE_ARCHIVE);
    }
  }

  private static String wrapper() {
    return "#!/bin/sh\nexec /" + ManagedRuntimeLayout.NODE_ROOT + "/bin/node \"$@\"\n";
  }
}
