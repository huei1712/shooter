package com.mysticarsenal.event;

import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.player.Player;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.living.LivingFallEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.item.GravityHammerItem;

/**
 * Xu ly cu lao xuong cua Bua Trong Luc.
 * <p>
 * Server co the tu tinh nguoi choi cham dat (PlayerTick) truoc khi nhan goi tin di chuyen
 * va tinh sat thuong roi (LivingFallEvent), nen ca hai noi deu co the kich hoat cu dap.
 * Sau khi dap, tag van giu them mot luc (co "done") de chan sat thuong roi den sau.
 */
@Mod.EventBusSubscriber(modid = MysticArsenal.MODID)
public final class HammerEvents {
    private static final int CUSHION_TICKS = 20;

    @SubscribeEvent
    public static void onFall(LivingFallEvent event) {
        if (!(event.getEntity() instanceof Player player) || player.level().isClientSide) return;
        CompoundTag data = player.getPersistentData();
        if (!data.contains(GravityHammerItem.SLAM_TAG)) return;
        CompoundTag tag = data.getCompound(GravityHammerItem.SLAM_TAG);
        event.setCanceled(true); // khong nhan sat thuong roi
        if (!tag.getBoolean("done")) {
            float fell = (float) Math.max(event.getDistance(), tag.getDouble("startY") - player.getY());
            GravityHammerItem.slam((ServerLevel) player.level(), player, tag.getFloat("charge"), fell);
        }
        data.remove(GravityHammerItem.SLAM_TAG);
    }

    @SubscribeEvent
    public static void onPlayerTick(TickEvent.PlayerTickEvent event) {
        if (event.phase != TickEvent.Phase.END || event.player.level().isClientSide) return;
        Player player = event.player;
        CompoundTag data = player.getPersistentData();
        if (!data.contains(GravityHammerItem.SLAM_TAG)) return;
        CompoundTag tag = data.getCompound(GravityHammerItem.SLAM_TAG);
        long now = player.level().getGameTime();

        if (tag.getBoolean("done")) {
            // Da dap xong: giu tag them mot chut de chan sat thuong roi, roi xoa
            if (now - tag.getLong("doneTime") > CUSHION_TICKS) data.remove(GravityHammerItem.SLAM_TAG);
            return;
        }

        long age = now - tag.getLong("time");
        // Roi xuong nuoc / bay / qua lau: huy
        if (age > 200 || player.isInWater() || player.getAbilities().flying) {
            data.remove(GravityHammerItem.SLAM_TAG);
            return;
        }
        if (player.onGround() && age > 1) {
            float fell = (float) Math.max(0, tag.getDouble("startY") - player.getY());
            GravityHammerItem.slam((ServerLevel) player.level(), player, tag.getFloat("charge"), fell);
            tag.putBoolean("done", true);
            tag.putLong("doneTime", now);
            player.resetFallDistance();
        }
    }

    private HammerEvents() {}
}
