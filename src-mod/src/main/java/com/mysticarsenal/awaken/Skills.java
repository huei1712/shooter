package com.mysticarsenal.awaken;

import com.mysticarsenal.pet.ElementPet;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.Iterator;
import java.util.List;

/** Tien ich cho chieu: tim ke dich quanh nguoi choi, hen gio chay viec sau vai tick. */
@Mod.EventBusSubscriber(modid = com.mysticarsenal.MysticArsenal.MODID)
public final class Skills {
    private static final List<Task> TASKS = new ArrayList<>();
    private static long tick;

    private record Task(long at, Runnable run) {
    }

    public static void later(int ticks, Runnable run) {
        synchronized (TASKS) {
            TASKS.add(new Task(tick + ticks, run));
        }
    }

    @SubscribeEvent
    public static void onServerTick(TickEvent.ServerTickEvent event) {
        if (event.phase != TickEvent.Phase.END) return;
        tick++;
        List<Task> due = new ArrayList<>();
        synchronized (TASKS) {
            for (Iterator<Task> it = TASKS.iterator(); it.hasNext(); ) {
                Task t = it.next();
                if (t.at <= tick) {
                    due.add(t);
                    it.remove();
                }
            }
        }
        for (Task t : due) {
            try {
                t.run.run();
            } catch (Exception e) {
                com.mojang.logging.LogUtils.getLogger().error("Mystic Arsenal skill task failed", e);
            }
        }
    }

    /**
     * Muc tieu hop le cho chieu (dung cho ca PvE va PvP):
     * quai hung du, sinh vat dang nham vao nguoi choi, va nguoi choi khac khi duoc phep danh nhau
     * (server bat PvP, khong cung doi). Khong tinh ban than, thu cung cua minh, dan lang, dong vat hien lanh.
     */
    public static boolean isTarget(Player player, LivingEntity e) {
        if (e == player || !e.isAlive() || e instanceof ArmorStand || e.isSpectator()) return false;
        if (e instanceof TamableAnimal t && t.isOwnedBy(player)) return false;
        if (e instanceof ElementPet pet && player.getUUID().equals(pet.getOwnerId())) return false;
        if (player.isAlliedTo(e)) return false;
        if (e instanceof Player other) return !other.isCreative() && player.canHarmPlayer(other);
        return e instanceof Enemy || (e instanceof Mob m && m.getTarget() == player);
    }

    public static boolean isEnemy(Player player, LivingEntity e) {
        return isTarget(player, e);
    }

    public static List<LivingEntity> enemies(Player player, double radius) {
        Vec3 c = player.position();
        List<LivingEntity> list = player.level().getEntitiesOfClass(LivingEntity.class, player.getBoundingBox().inflate(radius),
                e -> isTarget(player, e) && e.distanceToSqr(c) <= radius * radius);
        list.sort(Comparator.comparingDouble(e -> e.distanceToSqr(c)));
        return list;
    }

    private Skills() {}

}
