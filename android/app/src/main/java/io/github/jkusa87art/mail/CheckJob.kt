package io.github.jkusa87art.mail

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context

/** Co ok. 15 minut (rzadziej, gdy telefon oszczędza baterię) silnik sprawdza skrzynki i mówi o nowych wiadomościach. */
class CheckJob : JobService() {
    override fun onStartJob(p: JobParameters): Boolean { Engine.get(this).check((System.currentTimeMillis() and 0xfffffff).toInt()) { jobFinished(p, false) }; return true }
    override fun onStopJob(p: JobParameters) = false
    companion object {
        fun plan(c: Context) {
            val s = c.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler; if (s.getPendingJob(1) != null) return
            s.schedule(JobInfo.Builder(1, ComponentName(c, CheckJob::class.java)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15 * 60000L).setPersisted(true).build())
        }
    }
}
