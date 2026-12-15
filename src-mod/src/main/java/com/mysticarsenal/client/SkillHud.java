package com.mysticarsenal.client;

import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.gem.Gems;
import com.mysticarsenal.item.BloodBladeItem;
import com.mysticarsenal.item.SoulScytheItem;
import com.mysticarsenal.net.ModNetwork;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.RegisterGuiOverlaysEvent;
import net.minecraftforge.client.gui.overlay.VanillaGuiOverlay;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/** Bang nho canh thanh vat pham: cap vu khi, hoi chieu G/R, linh hon, con doi cua kiem huyet. */
@Mod.EventBusSubscriber(modid = MysticArsenal.MODID, bus = Mod.EventBusSubscriber.Bus.MOD, value = Dist.CLIENT)
public final class SkillHud {
    private static final int W = 92;

    @SubscribeEvent
    public static void register(RegisterGuiOverlaysEvent event) {
        event.registerAbove(VanillaGuiOverlay.HOTBAR.id(), "skill_hud", (gui, g, pt, sw, sh) -> render(g, pt, sw, sh));
    }

    private static void bar(GuiGraphics g, int x, int y, float fill, int color) {
        g.fill(x, y, x + W, y + 4, 0xAA000000);
        g.fill(x + 1, y + 1, x + 1 + (int) ((W - 2) * Math.max(0, Math.min(1, fill))), y + 3, color);
    }

    private static float fill(ItemStack stack, String key, String totalKey, long now) {
        if (stack.getTag() == null) return 1F;
        long ready = stack.getTag().getLong(key);
        int total = Math.max(1, stack.getTag().getInt(totalKey));
        return ready > now ? 1F - (float) (ready - now) / total : 1F;
    }

    private static void render(GuiGraphics g, float pt, int sw, int sh) {
        Minecraft mc = Minecraft.getInstance();
        LocalPlayer p = mc.player;
        if (p == null || mc.options.hideGui || p.isSpectator()) return;
        ItemStack stack = p.getMainHandItem();
        if (!Awakening.isWeapon(stack)) return;
        Font font = mc.font;
        int x = sw / 2 + 98, y = sh - 58;
        int lvl = Awakening.level(stack);
        boolean awake = lvl >= Awakening.MAX_LEVEL;
        y -= 17;
        g.fill(x - 3, y - 3, x + W + 3, y + 71, 0x66000000);

        // Cap + thanh kinh nghiem
        Component title = awake ? Component.translatable("hud.mysticarsenal.awakened")
                : Component.translatable("hud.mysticarsenal.level", lvl);
        g.drawString(font, title, x, y, awake ? 0xFFE1A6FF : 0xFFFFE070, true);
        float xp = awake ? 1F : (float) Awakening.kills(stack) / Awakening.nextThreshold(stack);
        bar(g, x, y + 10, xp, awake ? 0xFFC77DFF : 0xFFFFD040);

        // Chuot phai (hoi chieu cua vat pham)
        float cd = p.getCooldowns().getCooldownPercent(stack.getItem(), pt);
        g.drawString(font, Component.translatable(cd > 0 ? "hud.mysticarsenal.rmb_wait" : "hud.mysticarsenal.rmb_ready"), x, y + 17, cd > 0 ? 0xFFAAAAAA : 0xFF8CFF8C, true);
        bar(g, x, y + 27, 1 - cd, 0xFFFF9A3C);

        // G va R (hoi chieu luu trong vu khi)
        long now = p.level().getGameTime();
        float gf = fill(stack, ModNetwork.G_CD, ModNetwork.G_CD_TOTAL, now);
        g.drawString(font, Component.translatable(gf < 1 ? "hud.mysticarsenal.g_wait" : "hud.mysticarsenal.g_ready"), x, y + 34, gf < 1 ? 0xFFAAAAAA : 0xFF7FE3FF, true);
        bar(g, x, y + 44, gf, 0xFF4FC3F7);

        float alt = awake ? fill(stack, ModNetwork.ALT_CD, ModNetwork.ALT_CD_TOTAL, now) : 0F;
        String key = !awake ? "hud.mysticarsenal.r_locked" : (alt < 1 ? "hud.mysticarsenal.r_wait" : "hud.mysticarsenal.r_ready");
        g.drawString(font, Component.translatable(key), x, y + 51, !awake ? 0xFF777777 : (alt < 1 ? 0xFFAAAAAA : 0xFFE1A6FF), true);
        bar(g, x, y + 61, alt, 0xFFB46CFF);

        // Thong tin rieng cua vu khi
        Component extra = null;
        if (stack.getItem() instanceof SoulScytheItem) {
            extra = Component.translatable("hud.mysticarsenal.souls", SoulScytheItem.getSouls(stack), SoulScytheItem.MAX_SOULS);
        } else if (stack.getItem() instanceof BloodBladeItem) {
            extra = Component.translatable(BloodBladeItem.isHungry(stack) ? "hud.mysticarsenal.thirst" : "hud.mysticarsenal.fed",
                    Math.max(0, (BloodBladeItem.HUNGER_LIMIT - BloodBladeItem.getHunger(stack)) / 20));
        }
        int gems = Gems.list(stack).size();
        if (gems > 0) {
            Component gemLine = Component.translatable("hud.mysticarsenal.gems", gems, Gems.slots(stack));
            g.drawString(font, gemLine, x, y - 13, 0xFF7FE3FF, true);
        }
        if (extra != null) g.drawString(font, extra, x, y - (gems > 0 ? 24 : 13), 0xFF9FF0FF, true);
    }

    private SkillHud() {}
}
